/**
 * "Ruang nama" versi aplikasi. Versi utama kosong; versi uji (staging) = "staging".
 * Diisi saat build (NEXT_PUBLIC_APP_NS). Dipakai supaya versi staging yang dibuka di alamat yang sama
 * tidak berbagi data acara, sambungan ke layar LED, kunci operator, atau salinan offline dengan versi utama.
 */
export const NS = process.env.NEXT_PUBLIC_APP_NS ?? "";
export const ns = (name: string): string => (NS ? `${name}-${NS}` : name);
