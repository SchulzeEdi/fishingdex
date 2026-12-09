/**
 * Site: prazo para preparar e enviar uma foto. Ela já sai reduzida no canvas (≤ ~600 KB), então
 * 90 s cobrem ~55 kbit/s sem deixar o botão "salvando" girando para sempre (BUG-001).
 */
export const UPLOAD_TIMEOUT_MS = 90_000;
