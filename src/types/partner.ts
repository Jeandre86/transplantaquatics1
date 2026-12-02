export type PartnerCategory = 'Partners' | 'High Performance Partners' | 'Event Partners' | 'Collaborations';

export interface Partner {
  slug: string;
  name: string;
  category: PartnerCategory;
  tagline: string;
  description: string[];
  website: string;
  websiteLabel: string;
  logo: string;
  logoAlt: string;
}
