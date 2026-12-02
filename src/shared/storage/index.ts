// Fotos no Supabase Storage (lê o arquivo local com expo-file-system — fora de shared/api para não
// entrar nos testes de domínio, que rodam em Node).
export { imageContentType, imageExtension, storagePathFromPublicUrl, uploadPublicImage } from './storage';
