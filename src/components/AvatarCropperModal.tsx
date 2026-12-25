import React, { useCallback, useState } from 'react';
import Cropper, { Area } from 'react-easy-crop';
import { RotateCw, Upload, ZoomIn, Check, Trash2 } from 'lucide-react';
import { Modal } from './Modal';

interface AvatarCropperModalProps {
  open: boolean;
  currentAvatarUrl: string;
  onClose: () => void;
  onSave: (dataUrl: string) => void;
  onRemove?: () => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB source upload limit before compression
const TARGET_SIZE = 256;
const MAX_ENCODED_CHARS = 180000;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode selected image.'));
    img.src = src;
  });
}

async function renderCroppedAvatarDataUrl(
  imageSrc: string,
  pixelCrop: Area,
  rotationDeg: number
): Promise<string> {
  const image = await loadImage(imageSrc);
  const rad = (rotationDeg * Math.PI) / 180;

  // Step 1: draw rotated source onto intermediate canvas
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const bBoxWidth = Math.ceil(image.width * cos + image.height * sin);
  const bBoxHeight = Math.ceil(image.width * sin + image.height * cos);

  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = bBoxWidth;
  rotCanvas.height = bBoxHeight;
  const rotCtx = rotCanvas.getContext('2d');
  if (!rotCtx) throw new Error('Canvas 2D context unavailable.');

  rotCtx.translate(bBoxWidth / 2, bBoxHeight / 2);
  rotCtx.rotate(rad);
  rotCtx.drawImage(image, -image.width / 2, -image.height / 2);

  // Step 2: extract 1:1 cropped region and scale cleanly to 256x256
  const outCanvas = document.createElement('canvas');
  outCanvas.width = TARGET_SIZE;
  outCanvas.height = TARGET_SIZE;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) throw new Error('Canvas 2D context unavailable.');

  outCtx.fillStyle = '#0B1221';
  outCtx.fillRect(0, 0, TARGET_SIZE, TARGET_SIZE);
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(
    rotCanvas,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    TARGET_SIZE,
    TARGET_SIZE
  );

  // Adaptive JPEG compression keeping avatar compact for Firestore (zero Firebase Storage needed)
  let quality = 0.84;
  let dataUrl = outCanvas.toDataURL('image/jpeg', quality);
  while (dataUrl.length > MAX_ENCODED_CHARS && quality > 0.4) {
    quality -= 0.1;
    dataUrl = outCanvas.toDataURL('image/jpeg', quality);
  }
  return dataUrl;
}

export const AvatarCropperModal: React.FC<AvatarCropperModalProps> = ({
  open,
  currentAvatarUrl,
  onClose,
  onSave,
  onRemove,
}) => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const resetEditor = () => {
    setImageSrc(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setCroppedAreaPixels(null);
    setPreviewUrl(null);
    setError('');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid PNG, JPEG, or WebP image file.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('Selected image exceeds 10 MB. Please choose a smaller photo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageSrc(reader.result);
        setPreviewUrl(null);
        setZoom(1);
        setRotation(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const onCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleGeneratePreview = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    setBusy(true);
    setError('');
    try {
      const dataUrl = await renderCroppedAvatarDataUrl(imageSrc, croppedAreaPixels, rotation);
      setPreviewUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process image.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSave = () => {
    if (!previewUrl) return;
    onSave(previewUrl);
    resetEditor();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        resetEditor();
        onClose();
      }}
      title="Profile Picture Editor"
      subtitle="Crop, rotate, and compress locally (256×256 JPEG, zero external storage fees)"
    >
      <div className="space-y-4">
        {!imageSrc ? (
          <div className="space-y-4">
            <label className="flex flex-col items-center justify-center gap-2.5 p-8 rounded-2xl border-2 border-dashed border-slate-300 dark:border-white/20 hover:border-[#159D91] dark:hover:border-[#36D6C4] cursor-pointer transition-colors bg-white/40 dark:bg-white/4">
              <Upload className="w-6 h-6 text-[#159D91] dark:text-[#36D6C4]" />
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100">
                Choose Photo to Crop
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                PNG, JPG, or WebP · Automatically resized to 256×256 square
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            {currentAvatarUrl && onRemove && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onRemove();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-500/35 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Current Photo
                </button>
              </div>
            )}
          </div>
        ) : previewUrl ? (
          <div className="space-y-4">
            <div className="flex flex-col items-center gap-3 py-4">
              <img
                src={previewUrl}
                alt="Cropped avatar preview"
                className="w-32 h-32 rounded-full object-cover border-2 border-[#159D91] dark:border-[#36D6C4] shadow-lg"
              />
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                256×256 · Compressed {(previewUrl.length * 0.75 / 1024).toFixed(1)} KB
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
              >
                Adjust Crop
              </button>
              <button
                type="button"
                onClick={handleConfirmSave}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18]"
              >
                <Check className="w-3.5 h-3.5" />
                Save Profile Picture
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative w-full h-64 rounded-2xl overflow-hidden bg-slate-900">
              <Cropper
                image={imageSrc}
                crop={crop}
                zoom={zoom}
                rotation={rotation}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onRotationChange={setRotation}
                onCropComplete={onCropComplete}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <ZoomIn className="w-4 h-4 shrink-0" />
                <span>Zoom</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="flex-1 accent-[#159D91]"
                />
              </label>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-white/14 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Rotate 90°
                </button>
              </div>
            </div>

            <div className="flex justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={resetEditor}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-white/14 text-slate-700 dark:text-slate-200"
              >
                Choose Another
              </button>
              <button
                type="button"
                onClick={handleGeneratePreview}
                disabled={busy}
                className="px-5 py-2 text-xs font-semibold rounded-xl bg-[#159D91] dark:bg-[#36D6C4] text-white dark:text-[#080D18] disabled:opacity-50"
              >
                {busy ? 'Processing...' : 'Preview Crop'}
              </button>
            </div>
          </div>
        )}

        {error && <p className="text-xs font-medium text-red-500">{error}</p>}
      </div>
    </Modal>
  );
};
