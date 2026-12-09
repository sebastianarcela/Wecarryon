export async function uploadImageToCloudinary(file, cloudinaryConfig) {
  const cloudName = cloudinaryConfig?.cloudName || 'fh7sraur';
  const presets = [
    cloudinaryConfig?.uploadPreset || 'wecarryon_comprobantes',
    cloudinaryConfig?.fallbackPreset || 'wecarryon',
  ].filter(Boolean);

  let lastError = 'No se pudo subir la imagen.';

  for (const preset of [...new Set(presets)]) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('upload_preset', preset);

      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
        { method: 'POST', body: formData }
      );
      const data = await res.json();
      if (res.ok && data.secure_url) {
        return { ok: true, url: data.secure_url, presetUsed: preset };
      }
      lastError = data?.error?.message || `Error Cloudinary (${res.status})`;
    } catch (err) {
      lastError = err.message || 'Error de red al conectar con Cloudinary';
    }
  }
  return { ok: false, error: lastError };
}
