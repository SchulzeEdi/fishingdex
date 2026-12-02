/** Conversa no WhatsApp com mensagem pronta (o número já vem só com dígitos e DDI). */
export function whatsappUrl(phone: string, message: string): string {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
}

/** Rota até o pesqueiro no app de mapas (Google Maps abre no app, se instalado). */
export function directionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function instagramUrl(handle: string): string {
  return `https://instagram.com/${handle.replace(/^@/, '')}`;
}

/** Link público da ficha (o dono divulga; abre sem login no site). */
export function fisheryShareUrl(id: string): string {
  return `https://fishingdex.app/fisheries/${id}`;
}
