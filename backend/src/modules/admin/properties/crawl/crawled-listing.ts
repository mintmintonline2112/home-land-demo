import type { DeepPartial } from 'typeorm';
import type { Property } from '../entities/property.entity';

export type CrawledListing = { sourceKey: string; sourceUrl: string; data: DeepPartial<Property> };
