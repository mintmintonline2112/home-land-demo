import { parseOpenTabListing } from './zillow-open-tab';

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
