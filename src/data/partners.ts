import type { Partner } from '../types/partner';

export const PARTNERS: Partner[] = [{
  slug: 'world-transplant-games-federation',
  name: 'World Transplant Games Federation',
  category: 'Partners',
  tagline: 'The Federation is at the heart of the international Games that bring transplant athletes together.',
  description: [
    'The World Transplant Games Federation (WTGF) is an international organisation that celebrates successful transplantation through the World Transplant Games and promotes awareness of organ donation and the benefits of sport after transplant. The Federation says the first competitive event for transplant recipients was held in Portsmouth in 1978.',
    'Swimming has been part of the World Transplant Games since their beginning. Its programme includes individual races and relays across the recognised strokes, with event details set out in the rules for each Games.',
  ],
  website: 'https://wtgf.org/about-us/',
  websiteLabel: 'About the WTGF',
  logo: '/assets/world-transplant-games-federation-logo.png',
  logoAlt: 'World Transplant Games Federation',
}];

export function getPartner(slug: string) {
  return PARTNERS.find(partner => partner.slug === slug);
}
