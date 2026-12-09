// Fotos no Supabase Storage (lê o arquivo local com expo-file-system no app e reduz no canvas no
// site — fora de shared/api para não entrar nos testes de domínio, que rodam em Node).
export { MAX_UPLOAD_BYTES, imageContentType, imageExtension, type UploadImage } from './image-type';
export { UPLOAD_TIMEOUT_MS, storagePathFromPublicUrl, uploadPublicImage } from './storage';
