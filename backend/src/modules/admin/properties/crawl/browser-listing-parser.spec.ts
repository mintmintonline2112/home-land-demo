import { parseBrowserListing } from './browser-listing-parser';
import { browserListingUrl, getBrowserListingConfiguration } from './browser-listing-source';

const url = 'https://listings.example.com/homes/123';
const imageHosts = new Set(['listings.example.com', 'images.example.com']);
const offer = { '@type': 'Offer', businessFunction: 'http://purl.org/goodrelations/v1#Sell', availability: 'https://schema.org/InStock', price: 725000, priceCurrency: 'USD' };
const listing = {
  '@type': 'RealEstateListing', name: '123 Main Street', identifier: 'OC-123', description: 'Corner unit.',
  image: ['/front.jpg', { '@type': 'ImageObject', contentUrl: 'https://images.example.com/kitchen.jpg' }, 'https://unlisted.example.com/sink.jpg'],
  mainEntity: {
    '@type': 'Apartment', address: { streetAddress: '123 Main Street', addressLocality: 'Irvine', addressRegion: 'CA', postalCode: '92612' },
    numberOfBedrooms: 3, numberOfBathroomsTotal: 2.5, yearBuilt: 1998, floorSize: { value: 1650, unitCode: 'FTK' },
  },
  offers: offer,
};

describe('browser listing', () => {
  it('reads a California sale with description, supported specifications and allowed photos', () => {
    const result = parseBrowserListing([JSON.stringify(listing)], url, imageHosts);
    expect(result?.data).toMatchObject({
      title: '123 Main Street', source: 'browser', sourceUrl: url, listingId: 'OC-123', city: 'Irvine', state: 'CA',
      type: 'condo', status: 'For Sale', price: 725000, beds: 3, baths: 2.5, sqft: 1650, yearBuilt: 1998, description: 'Corner unit.',
      images: [
        { src: 'https://listings.example.com/front.jpg', alt: '123 Main Street' },
        { src: 'https://images.example.com/kitchen.jpg', alt: '123 Main Street' },
      ],
    });
    expect(parseBrowserListing([JSON.stringify(listing)], `${url}?ref=home`, imageHosts)?.sourceKey).toBe(result?.sourceKey);
  });

  it('resolves JSON-LD references and omits unknown units', () => {
    const result = parseBrowserListing([JSON.stringify({ '@graph': [
      { ...listing, mainEntity: { '@id': '#unit' }, offers: { '@id': '#offer' } },
      { ...listing.mainEntity, '@id': '#unit', '@type': 'House', accommodationCategory: 'Townhouse', floorSize: { value: 152, unitCode: 'MTK' } },
      { ...offer, '@id': '#offer', availability: 'https://schema.org/PreOrder' },
    ] })], url, imageHosts);
    expect(result?.data).toMatchObject({ type: 'townhouse', status: 'Coming Soon' });
    expect(result?.data).not.toHaveProperty('sqft');
  });

  it.each([
    { businessFunction: 'LeaseOut' }, { availability: 'SoldOut' }, { priceCurrency: 'CAD' }, { price: '0' },
  ])('skips an unsupported offer %j', (fields) => {
    expect(parseBrowserListing([JSON.stringify({ ...listing, offers: { ...offer, ...fields } })], url, imageHosts)).toBeNull();
  });

  it('rejects pages without listing data and restricts URL origin', () => {
    expect(() => parseBrowserListing(['{invalid JSON}'], url, imageHosts)).toThrow('RealEstateListing');
    expect(browserListingUrl(`${url}#details`, imageHosts)).toBe(url);
    expect(browserListingUrl('https://listings.example.com.evil.example/homes/1', imageHosts)).toBeNull();
    expect(browserListingUrl('https://someone@listings.example.com/homes/1', imageHosts)).toBeNull();
    expect(browserListingUrl('https://listings.example.com:444/homes/1', imageHosts)).toBeNull();
  });

  it('identifies configuration errors before accepting a partner URL', () => {
    const saved = process.env;
    try {
      process.env = { ...saved, PROPERTY_CRAWL_BROWSER_HOST: 'listings.example.com', PROPERTY_CRAWL_CHROME_PATH: process.execPath };
      expect(getBrowserListingConfiguration()).toMatchObject({ source: null, issue: expect.stringContaining('địa chỉ minh họa') });
      process.env.PROPERTY_CRAWL_BROWSER_HOST = 'www.zillow.com';
      expect(getBrowserListingConfiguration()).toMatchObject({ source: null, issue: expect.stringContaining('Trang tìm kiếm Zillow') });
      process.env.PROPERTY_CRAWL_BROWSER_HOST = 'listings.partner.test';
      expect(getBrowserListingConfiguration().source?.host).toBe('listings.partner.test');
      process.env.PROPERTY_CRAWL_CHROME_PATH = 'missing-chrome';
      expect(getBrowserListingConfiguration()).toMatchObject({ source: null, issue: expect.stringContaining('PROPERTY_CRAWL_CHROME_PATH') });
    } finally { process.env = saved; }
  });
});
