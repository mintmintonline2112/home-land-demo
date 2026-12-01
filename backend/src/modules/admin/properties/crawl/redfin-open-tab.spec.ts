import { parseRedfinOpenTab } from './redfin-open-tab';

const url = 'https://www.redfin.com/CA/San-Francisco/1-Steuart-Ln-94105/unit-605/home/189141674';
const snapshot = {
  heading: '1 Steuart Ln #605, San Francisco, CA 94105',
  summary: '47 photos\nPending\n$2,695,000\nEst. $0/mo\n2\nbd\n2 ba\n1,764\nsq ft',
  facts: 'Condo\nProperty Type\n2021\nYear Built',
  pageTitle: '1 Steuart Ln #605 | MLS# 426176398 | Redfin',
  photoUrls: ['https://ssl.cdn-redfin.com/photo-1.jpg', 'https://ssl.cdn-redfin.com/photo-1.jpg', 'https://example.com/logo.png'],
};

it('captures a pending Redfin condo with its own source, list price and photos', () => {
  expect(parseRedfinOpenTab(url, snapshot)).toMatchObject({ sourceKey: '189141674', sourceUrl: url, data: {
    source: 'redfin', status: 'Pending', price: 2695000, type: 'condo', city: 'San Francisco', region: 'bay-area',
    listingId: '426176398', beds: 2, baths: 2, sqft: 1764, yearBuilt: 2021,
    images: [{ src: 'https://ssl.cdn-redfin.com/photo-1.jpg' }],
  } });
});

it('does not treat an off-market estimate as a listing price', () => {
  expect(() => parseRedfinOpenTab(url, { ...snapshot, summary: 'Off Market\n$2,000,000' })).toThrow('trạng thái');
});
