import { parseOpenTabListing, readZillowCoordinates } from './zillow-open-tab';

const url = 'https://www.zillow.com/homedetails/example/123_zpid/';
const heading = '42 Example St, Irvine, CA 92612';
const summary = 'For sale\n$660,000\n42 Example St, Irvine, CA 92612\n4\nbeds\n2.5\nbaths\n2,992\nsqft';

it('reads the price and specifications shown for one Zillow listing', () => {
  const listing = parseOpenTabListing(url, heading, summary, 'Single Family Residence\nBuilt in 2003', 'Listing | MLS #26-6991 | Zillow');
  expect(listing).toMatchObject({ sourceKey: '123', data: { price: 660000, beds: 4, baths: 2.5, sqft: 2992, yearBuilt: 2003, listingId: '26-6991', type: 'house' } });
  expect(listing.data).not.toHaveProperty('images');
});

it('rejects an off-market listing even if a dollar value is shown', () => {
  expect(() => parseOpenTabListing(url, heading, summary.replace('For sale', 'Off market'), 'Condominium', 'Zillow')).toThrow();
});

it('reads the recorded sale price from Sold for, including when the page shows a different estimate', () => {
  const soldSummary = summary.replace('For sale\n$660,000', '$1,756,300');
  const listing = parseOpenTabListing(url, heading, soldSummary, 'Single Family Residence\nBuilt in 1977', 'Zillow', 'Sold for $1,800,000');
  expect(listing.data).toMatchObject({ status: 'Sold', price: 1800000, yearBuilt: 1977 });
  expect(() => parseOpenTabListing(url, heading, soldSummary, 'Single Family Residence', 'Zillow', 'Sold')).toThrow('giá đã bán');
});

it('uses the listing status badge when it is separate from the address and price', () => {
  const listing = parseOpenTabListing(url, heading, summary.replace('For sale\n', ''), 'Single Family Residence', 'Zillow', 'For sale');
  expect(listing.data.status).toBe('For Sale');
  expect(() => parseOpenTabListing(url, heading, summary, 'Condominium', 'Zillow', 'Off market')).toThrow();
});

it('keeps unique photo URLs from the listing image host', () => {
  const photo = 'https://photos.zillowstatic.com/listing.webp';
  const listing = parseOpenTabListing(url, heading, summary, 'Condominium', 'Zillow', '', [photo, photo, 'https://example.com/else.webp']);
  expect(listing.data.images).toEqual([{ src: photo, alt: '42 Example St, Irvine' }]);
});

it('reads a property type with a Zillow qualifier and prefers it to later listing text', () => {
  const listing = parseOpenTabListing(url, heading, summary, 'Single Family Residence, Residential\nBuilt in 1978\nTownhouse', 'Zillow');
  expect(listing.data).toMatchObject({ type: 'house', yearBuilt: 1978 });
  expect(() => parseOpenTabListing(url, heading, summary, 'Vacant Land', 'Zillow')).toThrow('loại nhà');
});

it('reads coordinates for the open home after navigating from another listing', () => {
  const home = { zpid: 123, latitude: 33.67123, longitude: -117.71891 };
  const previousHome = { zpid: 456, latitude: 33.75001, longitude: -117.83001 };
  const documentState = { props: { pageProps: { componentProps: {
    gdpClientCache: JSON.stringify({ previous: { property: previousHome } }),
  } } } };
  const element = {
    ownerDocument: { getElementById: () => ({ textContent: JSON.stringify(documentState) }) },
    '__reactFiber$test': { return: { memoizedProps: { property: home } } },
  } as unknown as Element;
  const coordinates = readZillowCoordinates(element, '123');
  expect(parseOpenTabListing(url, heading, summary, 'Condominium', 'Zillow', '', [], coordinates).data)
    .toMatchObject({ latitude: home.latitude, longitude: home.longitude });
});

it('uses the embedded coordinates only when both are valid and belong to the requested home', () => {
  const home = { zpid: 123, latitude: 33.67123, longitude: -117.71891 };
  const heading = (property: { zpid: number; latitude: number | null; longitude: number }) => ({
    ownerDocument: { getElementById: () => ({ textContent: JSON.stringify({
      props: { pageProps: { componentProps: { gdpClientCache: { listing: { property } } } } },
    }) }) },
  }) as unknown as Element;
  expect(readZillowCoordinates(heading(home), '123')).toEqual({ latitude: home.latitude, longitude: home.longitude });
  expect(readZillowCoordinates(heading(home), '456')).toBeNull();
  expect(readZillowCoordinates(heading({ ...home, latitude: null }), '123')).toBeNull();
  expect(readZillowCoordinates(heading({ ...home, longitude: 117.71891 }), '123')).toBeNull();
});
