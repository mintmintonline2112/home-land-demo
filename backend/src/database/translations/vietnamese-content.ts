/**
 * Bản dịch tiếng Việt của nội dung CMS có sẵn (trang, section, menu, danh mục blog, 12 bài blog), ghi vào cột translations.vi.
 * Dùng bởi: migrations/1792302000000-vietnamese_content.ts.
 * Lưu ý: key là tên field của entity (camelCase: metaTitle…). Mảng object trong metadata (items, stats, topics) dịch theo vị trí,
 * chỉ cần field chữ — backend gộp theo vị trí (common/i18n/translations.ts). Bài blog chỉ nhận bản dịch khi slug và tiêu đề tiếng Anh
 * còn khớp (bài đã sửa thì bỏ qua để không lệch nội dung). Sửa bản dịch về sau thì sửa trong Admin, không sửa file này.
 */
export type TranslationFields = Record<string, unknown>;

export const PAGE_TRANSLATIONS: Record<string, TranslationFields> = {
  home: {
    title: 'Trang chủ',
    eyebrow: 'Sean Truong · First Team Real Estate',
    lead: 'Mua hoặc bán nhà tại Quận Cam (Orange County) hay vùng Bay Area — Sean có hơn 15 năm kinh nghiệm tại địa phương, phục vụ khách hàng bằng tiếng Việt và tiếng Anh.',
    metaTitle: 'Sean Truong | Mua bán nhà Quận Cam & Bay Area — Môi giới người Việt',
    metaDescription:
      'Mua hoặc bán nhà tại Quận Cam (Orange County) và vùng Bay Area cùng Sean Truong, Realtor® của First Team Real Estate — tư vấn tận tình bằng tiếng Việt.',
  },
  properties: {
    title: 'Tìm nhà',
    eyebrow: 'Nhà đang bán',
    metaTitle: 'Tìm nhà đang bán | Sean Truong Real Estate',
    metaDescription:
      'Tìm nhà đang bán tại Quận Cam (Orange County) và vùng Bay Area cùng Sean Truong, First Team Real Estate — môi giới nói tiếng Việt.',
  },
  about: {
    title: 'Về Sean',
    eyebrow: 'Realtor® · First Team Real Estate',
    metaTitle: 'Về Sean Truong | Môi giới bất động sản người Việt tại California',
    metaDescription:
      'Sean Truong — Realtor® của First Team Real Estate, phục vụ Quận Cam (Orange County) và vùng Bay Area bằng tiếng Việt và tiếng Anh.',
  },
  news: {
    title: 'Tin thị trường & Cẩm nang',
    eyebrow: 'Tài liệu',
    lead: 'Thông tin giúp bạn mua, bán nhà và an cư tại California thật vững vàng.',
    metaTitle: 'Tin thị trường & Cẩm nang mua bán nhà | Sean Truong Real Estate',
    metaDescription:
      'Tin thị trường nhà đất Quận Cam và Bay Area, cẩm nang mua bán nhà và kinh nghiệm định cư California từ Sean Truong, First Team Real Estate.',
  },
  contact: {
    title: 'Đặt lịch tư vấn',
    eyebrow: 'Liên hệ',
    metaTitle: 'Liên hệ | Sean Truong Real Estate',
    metaDescription:
      'Đặt lịch tư vấn mua hoặc bán nhà miễn phí với Sean Truong, First Team Real Estate — Quận Cam và Bay Area, nói tiếng Việt.',
  },
};

export const SECTION_TRANSLATIONS: Record<string, Record<string, TranslationFields>> = {
  home: {
    hero: {
      heading: 'Người đồng hành tin cậy trên thị trường nhà đất California',
      subheading: 'Sean Truong · First Team Real Estate',
      content:
        '<p>Mua hoặc bán nhà tại Quận Cam (Orange County) hay vùng Bay Area — Sean có hơn 15 năm kinh nghiệm tại địa phương, phục vụ khách hàng bằng tiếng Việt và tiếng Anh.</p>',
      metadata: {
        imageAlt: 'Ngôi nhà hiện đại có hồ bơi tại California',
        areaLabel: 'Khu vực',
        typeLabel: 'Loại nhà',
        priceLabel: 'Khoảng giá',
        searchLabel: 'Tìm kiếm',
        anyAreaLabel: 'Tất cả khu vực',
        anyTypeLabel: 'Tất cả loại nhà',
        keywordLabel: 'Từ khóa',
        anyPriceLabel: 'Mọi mức giá',
        keywordPlaceholder: 'Khu dân cư, tên đường, ZIP...',
      },
    },
    'key-figures': {
      metadata: {
        stats: [
          { note: 'Quận Cam & vùng Bay Area', label: 'Năm kinh nghiệm tại địa phương' },
          { note: 'Người mua, người bán & nhà đầu tư', label: 'Gia đình đã có nhà' },
          { note: 'Môi giới FirstTeam® khắp Nam California', label: 'Mạng lưới công ty' },
          { note: 'LeadingRE® — hơn 500 công ty thành viên', label: 'Quốc gia trên thế giới' },
        ],
      },
    },
    featured: {
      heading: 'Nhà nổi bật',
      subheading: 'Nhà chọn lọc',
      content: '<p>Những căn nhà được chọn lọc tại Quận Cam và vùng Bay Area.</p>',
      metadata: { allLabel: 'Tất cả', ctaLabel: 'Xem tất cả nhà đang bán' },
    },
    areas: {
      heading: 'Tìm khu dân cư phù hợp',
      subheading: 'Khu vực phục vụ',
      content:
        '<p>Từ bờ biển Quận Cam đến San Diego và vùng Bay Area — khám phá những khu dân cư Sean hiểu rõ nhất.</p>',
      metadata: {
        items: [
          { alt: 'Các tòa văn phòng Irvine Spectrum', text: 'Khu quy hoạch bài bản & trường học hàng đầu' },
          { alt: 'Toàn cảnh South Costa Mesa từ trên cao', text: 'South Coast Plaza, nghệ thuật & gần biển' },
          { alt: 'Nhà chứa khinh khí cầu lịch sử ở Tustin', text: 'Nét cổ kính Old Town & nhà chứa khinh khí cầu lịch sử' },
          { alt: 'Biển chào mừng đến Fountain Valley', text: 'Khu dân cư yên tĩnh & công viên Mile Square' },
          { alt: 'Toàn cảnh Newport Beach, bán đảo Balboa và cầu tàu', text: 'Sang trọng ven biển & cuộc sống bên cảng' },
          { alt: 'Cầu tàu Huntington Beach lúc hoàng hôn', text: 'Surf City USA & nhà sát biển' },
          { alt: 'Cầu Cổng Vàng, San Francisco', text: 'Cuộc sống đô thị biểu tượng' },
          { alt: 'Đường chân trời trung tâm San Diego nhìn từ Coronado', text: 'Thành phố biển nắng ấm & nhịp sống thư thả' },
          { alt: 'Trung tâm San Jose về đêm', text: 'Khu dân cư giữa trung tâm công nghệ' },
        ],
      },
    },
    'why-sean': {
      heading: 'Người môi giới luôn đặt bạn lên hàng đầu',
      subheading: 'Vì sao chọn Sean',
      content:
        '<p>Mọi khách hàng đều nhận cùng một cam kết: tư vấn thẳng thắn, thương lượng sắc bén và hỗ trợ trọn vẹn từ cuộc gọi đầu tiên đến ngày nhận nhà.</p>',
      metadata: {
        items: [
          {
            title: 'Am hiểu địa phương',
            text: 'Hơn 15 năm sống và làm việc tại Quận Cam và vùng Bay Area — Sean hiểu rõ câu chuyện của từng khu dân cư.',
          },
          {
            title: 'Mạng lưới First Team',
            text: 'Được hậu thuẫn bởi một trong những công ty môi giới độc lập hàng đầu Nam California cùng mạng lưới nhà sang trọng toàn cầu — Luxury Portfolio International® và LeadingRE®.',
          },
          {
            title: 'Tiếng Việt & tiếng Anh',
            text: 'Phục vụ song ngữ trọn vẹn — hợp đồng, thương lượng và mọi hướng dẫn đều được giải thích rõ ràng bằng ngôn ngữ bạn muốn.',
          },
          {
            title: 'Thương lượng hiệu quả',
            text: 'Thành tích giúp người mua thắng giá và người bán đạt giá cao nhất tại những thị trường cạnh tranh.',
          },
        ],
      },
    },
    'sell-cta': {
      heading: 'Bạn đang tính bán nhà?',
      content: '<p>Nhận định giá nhà miễn phí, không ràng buộc, cùng kế hoạch tiếp thị riêng từ Sean.</p>',
      metadata: { ctaLabel: 'Định giá nhà của bạn' },
    },
    'about-sean': {
      heading: 'Sean Truong',
      subheading: 'Về Sean',
      content:
        '<p>Hơn 15 năm qua, Sean đã giúp nhiều gia đình, chuyên gia và người mua từ nước ngoài tìm được chỗ đứng tại California — từ căn condo đầu tiên ở San Jose đến biệt thự ở Newport Beach.</p><p>Là môi giới người Mỹ gốc Việt nói được hai thứ tiếng, Sean đặc biệt tự hào khi đồng hành cùng các gia đình Việt qua từng bước của hành trình mua nhà tại Mỹ.</p>',
      metadata: {
        role: 'Realtor® · First Team Real Estate',
        ctaLabel: 'Tìm hiểu thêm về Sean',
        imageAlt: 'Sean Truong, Realtor của First Team Real Estate',
        cta2Label: 'Đặt lịch tư vấn',
        highlights: ['Hơn 350 căn nhà đã bán', 'Quận Cam & Bay Area', 'Tiếng Việt & tiếng Anh', 'Hỗ trợ chuyển đến & người mua nước ngoài'],
      },
    },
    resources: {
      heading: 'Tin thị trường & Cẩm nang',
      subheading: 'Tài liệu',
      content: '<p>Thông tin giúp bạn mua, bán nhà và an cư tại California thật vững vàng.</p>',
      metadata: { moreLabel: 'Đọc tiếp' },
    },
  },
  about: {
    profile: {
      heading: 'Sean Truong',
      subheading: 'Realtor® · First Team Real Estate',
      content:
        '<p>Sean bắt đầu sự nghiệp bất động sản hơn 15 năm trước với một niềm tin giản dị: mua nhà ở Mỹ phải là niềm vui, không phải gánh nặng. Từ đó đến nay, anh đã giúp hơn 350 gia đình mua và bán nhà thành công — từ căn condo đầu tiên ở San Jose đến biệt thự ở Newport Beach và Villa Park.</p><p>Là môi giới người Mỹ gốc Việt nói được hai thứ tiếng, Sean đặc biệt tự hào được phục vụ cộng đồng người Việt, cùng khách hàng đi qua từng giấy tờ, từng quyết định bằng ngôn ngữ họ thấy thoải mái nhất. Với người mua từ nước ngoài, anh hợp tác cùng các chuyên gia di trú và tài chính uy tín để việc chuyển đến California diễn ra suôn sẻ.</p>',
      metadata: {
        role: 'Phục vụ Quận Cam & vùng Bay Area',
        ctaLabel: 'Đặt lịch tư vấn',
        imageAlt: 'Sean Truong, Realtor của First Team Real Estate',
        cta2Label: 'Xem nhà đang bán',
        highlights: ['Hơn 350 căn nhà đã bán', 'Hơn 15 năm kinh nghiệm', 'Tiếng Việt & tiếng Anh', 'Hỗ trợ chuyển đến & người mua nước ngoài'],
      },
    },
    background: {
      heading: 'Kinh nghiệm bạn có thể tin cậy',
      subheading: 'Quá trình làm nghề',
      metadata: {
        items: [
          {
            title: 'First Team Real Estate',
            text: 'Thành viên sáng lập của Luxury Portfolio International® và thuộc Leading Real Estate Companies of the World® — đưa mỗi căn nhà đến với người mua toàn cầu.',
          },
          {
            title: 'Có giấy phép hành nghề',
            text: 'Realtor® có giấy phép của bang California, hồ sơ hành nghề tốt, thường xuyên học nâng cao về thương lượng, tài chính và đạo đức nghề nghiệp.',
          },
          {
            title: 'Am hiểu thị trường',
            text: 'Chiến lược định giá, cơ hội nhà chưa rao bán công khai và tư vấn dựa trên số liệu tại hai thị trường sôi động bậc nhất nước Mỹ.',
          },
          {
            title: 'Gắn bó cộng đồng',
            text: 'Thành viên tích cực của cộng đồng người Mỹ gốc Việt tại Quận Cam — là hàng xóm của bạn, không chỉ là người môi giới.',
          },
        ],
      },
    },
    testimonials: {
      heading: 'Khách hàng nói gì',
      subheading: 'Cảm nhận',
      metadata: {
        items: [
          {
            text: 'Sean giúp chúng tôi mua căn nhà đầu tiên ở Irvine. Anh giải thích mọi thứ bằng tiếng Việt cho ba mẹ tôi và thương lượng được thấp hơn giá rao 40 ngàn đô. Không có anh, chúng tôi đã không làm được.',
            label: 'Người mua · Irvine, CA',
            title: 'Gia đình Nguyễn',
          },
          {
            text: 'Căn nhà ở Newport Beach của chúng tôi bán được sau chín ngày, cao hơn giá rao và có nhiều người trả giá. Kế hoạch tiếp thị và lời khuyên trang trí nhà của Sean đã tạo nên khác biệt.',
            label: 'Người bán · Newport Beach, CA',
          },
          {
            text: 'Chúng tôi chuyển từ nước ngoài sang và Sean lo hết mọi thứ — giới thiệu vay vốn, tìm hiểu trường học, cả điện nước. Phục vụ trọn gói thật sự ngay từ ngày đầu.',
            label: 'Người mua chuyển đến · San Jose, CA',
          },
        ],
      },
    },
    network: {
      heading: 'Cả một đội ngũ đứng sau mỗi giao dịch',
      subheading: 'Mạng lưới chuyên gia',
      content:
        '<p>Sean kết nối bạn với những chuyên gia đáng tin cậy ở mỗi bước — để không có việc gì bị bỏ sót.</p>',
      metadata: {
        items: [
          {
            title: 'Ngân hàng & vay vốn',
            text: 'Đối tác cho vay uy tín cho các khoản vay thông thường, vay jumbo và vay dành cho người nước ngoài.',
          },
          {
            title: 'Escrow & Title',
            text: 'Nhân viên escrow và title giàu kinh nghiệm, giúp việc chuyển nhượng suôn sẻ và đúng hạn.',
          },
          {
            title: 'Kiểm tra nhà & nhà thầu',
            text: 'Thợ kiểm tra nhà, người trang trí nhà và thợ sửa chữa đáng tin cậy để bảo vệ khoản đầu tư của bạn.',
          },
          {
            title: 'Worldwide Path',
            text: 'Dành cho khách hàng quốc tế — nguồn tư vấn di trú chiến lược để lên kế hoạch chuyển đến Mỹ.',
          },
        ],
      },
    },
    'move-cta': {
      heading: 'Sẵn sàng cho bước tiếp theo?',
      content: '<p>Đặt lịch tư vấn mua hoặc bán nhà miễn phí với Sean — không áp lực, chỉ có lời khuyên thật lòng.</p>',
      metadata: { ctaLabel: 'Đặt lịch tư vấn' },
    },
  },
  contact: {
    consultation: {
      heading: 'Cho Sean biết mục tiêu của bạn',
      content: '<p>Điền form bên dưới, Sean sẽ đích thân liên hệ lại với bạn trong vòng 24 giờ.</p>',
      metadata: {
        topics: [
          { label: 'Tư vấn mua nhà' },
          { label: 'Tư vấn bán nhà' },
          { label: 'Định giá nhà miễn phí' },
          { label: 'Nhà sang trọng & nhà chưa rao bán' },
          { label: 'Chuyển đến / Người mua nước ngoài' },
          { label: 'Khác' },
        ],
        phoneNote: 'Gọi hoặc nhắn tin — tiếng Việt hay tiếng Anh đều được',
        labelEmail: 'Email',
        labelHours: 'Thời gian làm việc',
        labelPhone: 'Điện thoại',
        labelOffice: 'Văn phòng',
        submitLabel: 'Gửi tin nhắn',
        messagePlaceholder: 'Cho Sean biết bạn đang tìm gì — khu vực, thời gian, ngân sách...',
      },
    },
  },
};

export const MENU_TRANSLATIONS: { label: string; href: string; vi: string }[] = [
  { label: 'Buy', href: '/properties', vi: 'Mua nhà' },
  { label: 'Sell', href: '/contact?topic=sell', vi: 'Bán nhà' },
  { label: 'Orange County', href: '/properties?keyword=Orange%20County', vi: 'Quận Cam' },
  { label: 'Areas', href: '/properties#areas', vi: 'Khu vực' },
  { label: 'Blogs', href: '/news', vi: 'Tin tức' },
  { label: 'About Sean', href: '/about', vi: 'Về Sean' },
  { label: 'Contact', href: '/contact', vi: 'Liên hệ' },
  { label: 'Property Search', href: '/properties', vi: 'Tìm nhà' },
  { label: 'Featured Homes', href: '/#featured', vi: 'Nhà nổi bật' },
  { label: 'Luxury', href: '/properties?price=5000%2B', vi: 'Nhà sang trọng' },
  { label: 'Home Valuation', href: '/home-valuation', vi: 'Định giá nhà' },
  { label: 'Seller Consultation', href: '/contact?topic=sell', vi: 'Tư vấn bán nhà' },
  { label: 'Westminster (Little Saigon)', href: '/properties?keyword=Westminster', vi: 'Westminster (Little Saigon)' },
  { label: 'Market Updates', href: '/news?category=market-update', vi: 'Tin thị trường' },
  { label: 'Buyer & Seller Guides', href: '/news?category=guides', vi: 'Cẩm nang mua & bán' },
  { label: 'Relocation', href: '/news?category=relocation', vi: 'Chuyển đến California' },
];

export const BLOG_CATEGORY_TRANSLATIONS: Record<string, TranslationFields> = {
  'market-update': {
    name: 'Tin thị trường',
    description: 'Giá nhà, nguồn cung và lãi suất tại Quận Cam và vùng Bay Area',
  },
  guides: {
    name: 'Cẩm nang mua & bán',
    description: 'Hướng dẫn từng bước mua và bán nhà tại California',
  },
  relocation: {
    name: 'Chuyển đến California',
    description: 'Chuyển đến California — người mua nước ngoài, trường học và cộng đồng',
  },
};

export const BLOG_POST_TRANSLATIONS: { slug: string; englishTitle: string; vi: TranslationFields }[] = [
  {
    slug: '2026-orange-county-market-update',
    englishTitle: '2026 Orange County Market Update',
    vi: {
      title: 'Thị trường nhà Quận Cam 2026: cập nhật mới nhất',
      excerpt: 'Giá nhà, nguồn cung và lãi suất mùa thu này đang đi về đâu — và điều đó có ý nghĩa gì với người mua lẫn người bán.',
      content:
        '<p>Giá nhà tại Quận Cam giữ vững suốt mùa hè nhờ nguồn cung hạn chế ở Irvine, Newport Beach và Tustin.</p><p>Lãi suất vay mua nhà đã hạ nhẹ, kéo nhiều người mua quay lại các buổi open house. Với người bán, những căn nhà được chuẩn bị kỹ và định giá sát thị trường vẫn tiếp tục nhận nhiều lời trả giá.</p><p>Bạn đang tính bước tiếp theo? Hãy đặt lịch tư vấn để xem số liệu chi tiết của từng khu dân cư.</p>',
    },
  },
  {
    slug: 'buyer-guide-from-pre-approval-to-keys',
    englishTitle: 'Buyer Guide: From Pre-Approval to Keys',
    vi: {
      title: 'Cẩm nang mua nhà: từ pre-approval đến ngày nhận chìa khóa',
      excerpt: 'Hướng dẫn từng bước quy trình mua nhà tại California, gồm escrow, title và chi phí đóng hồ sơ.',
      content:
        '<p>Mua nhà ở California bắt đầu bằng việc xin pre-approval (chấp thuận vay sơ bộ) để bạn biết rõ ngân sách và tự tin khi trả giá.</p><p>Khi lời trả giá được chấp nhận, escrow được mở: kiểm tra nhà, thẩm định giá, duyệt khoản vay và kiểm tra giấy tờ sở hữu (title) đều diễn ra trong thời gian contingency.</p><p>Ngày đóng hồ sơ, bạn ký giấy tờ cuối cùng, tiền được chuyển, giấy chủ quyền được đăng ký — và bạn nhận chìa khóa.</p>',
    },
  },
  {
    slug: 'relocating-to-california-from-abroad',
    englishTitle: 'Relocating to California From Abroad',
    vi: {
      title: 'Từ nước ngoài chuyển đến California: những điều cần biết',
      excerpt: 'Điều người mua nước ngoài và người mới đến cần biết — vay vốn, trường học, cộng đồng và ổn định cuộc sống.',
      content:
        '<p>Người nước ngoài được phép mua nhà tại California, nhưng lựa chọn vay vốn, giấy tờ và vấn đề thuế sẽ khác với người mua trong nước.</p><p>Chọn đúng khu dân cư thường xoay quanh trường học, quãng đường đi làm và văn hóa — Quận Cam và vùng Bay Area đều có nhiều lựa chọn tốt cho gia đình.</p><p>Sean làm việc với khách hàng bằng tiếng Việt và tiếng Anh để việc chuyển đến diễn ra suôn sẻ nhất.</p>',
    },
  },
  {
    slug: 'bay-area-housing-market-fall-2026',
    englishTitle: 'Bay Area Housing Market: Fall 2026 Snapshot',
    vi: {
      title: 'Thị trường nhà Bay Area: toàn cảnh mùa thu 2026',
      excerpt: 'Nhu cầu ở Silicon Valley vẫn mạnh trong khi condo San Francisco mở ra cơ hội mới — đây là những gì số liệu cho thấy mùa này.',
      content:
        '<p>Giá nhà vùng Bay Area giữ ổn định đến cuối hè; nhà riêng ở San Jose, Sunnyvale và Mountain View vẫn nhận nhiều lời trả giá khi được định giá hợp lý.</p><h2>Nơi người mua còn dư địa thương lượng</h2><p>Condo ở San Francisco — nhất là khu SoMa và Mission Bay — đang nằm trên thị trường lâu hơn nhà riêng. Người mua có thêm thời gian, thêm lợi thế khi kiểm tra nhà, và đôi khi được người bán hỗ trợ chi phí đóng hồ sơ.</p><h2>Điều người bán nên biết</h2><ul><li>Nhà được trang trí và chụp ảnh chuyên nghiệp vẫn bán nhanh nhất.</li><li>Định giá thấp hơn một chút so với các căn tương tự vừa bán đang thu hút lời trả giá mạnh nhất.</li><li>Kiểm tra nhà trước khi rao bán giúp hạn chế thương lượng lại trong escrow.</li></ul><p>Bạn đang tính chuyển nhà mùa thu này? Sean có thể chuẩn bị báo cáo giá theo từng khu dân cư cho căn nhà của bạn hoặc khu vực bạn nhắm tới.</p>',
    },
  },
  {
    slug: 'irvine-vs-tustin-which-community-fits-your-family',
    englishTitle: 'Irvine vs. Tustin: Which Community Fits Your Family?',
    vi: {
      title: 'Irvine hay Tustin: khu nào hợp với gia đình bạn?',
      excerpt: 'So sánh hai khu dân cư được các gia đình ưa chuộng nhất Quận Cam — trường học, kiểu nhà, giá cả và đường đi làm.',
      content:
        '<p>Irvine và Tustin nằm sát nhau nhưng mang lại lối sống và mức giá khác nhau. Dưới đây là so sánh nhanh để bạn biết nên bắt đầu tìm nhà ở đâu.</p><h2>Irvine</h2><p>Các khu dân cư được quy hoạch bài bản, trường học Irvine Unified đạt nhiều giải thưởng và tiện ích cộng đồng kiểu khu nghỉ dưỡng. Nhà xây mới khá phổ biến, phần lớn khu dân cư có HOA và thuế Mello-Roos.</p><h2>Tustin</h2><p>Pha trộn nét cổ kính của Old Town, nhà mới ở Tustin Legacy và những biệt thự đất rộng ở North Tustin — thường không có HOA. Giá mỗi square foot thường thấp hơn Irvine.</p><h2>Tóm lại</h2><p>Nếu ưu tiên nhà mới và tiện ích, Irvine khó có đối thủ. Nếu bạn muốn đất rộng, nhà có cá tính hoặc linh hoạt hơn, Tustin rất đáng cân nhắc.</p>',
    },
  },
  {
    slug: 'mortgage-rates-this-fall-what-buyers-should-do',
    englishTitle: 'Mortgage Rates This Fall: What Buyers Should Do Now',
    vi: {
      title: 'Lãi suất vay mua nhà mùa thu này: người mua nên làm gì?',
      excerpt: 'Lãi suất đã hạ so với đỉnh mùa hè. Đây là cách khóa lãi suất, so sánh ngân hàng và giữ sức cạnh tranh.',
      content:
        '<p>Sau một mùa hè nhiều biến động, lãi suất vay mua nhà đã hạ nhẹ — đủ để kéo thêm người mua quay lại thị trường.</p><h2>Ba việc người mua nên làm</h2><ul><li><strong>Xin pre-approval đã qua thẩm định đầy đủ</strong> để lời trả giá của bạn mạnh như trả tiền mặt.</li><li><strong>So sánh ít nhất ba ngân hàng</strong> — chênh lệch lãi suất nhỏ cũng cộng dồn rất lớn sau 30 năm.</li><li><strong>Hỏi về rate buydown</strong> (mua giảm lãi suất), khoản người bán đôi khi hỗ trợ dưới dạng credit.</li></ul><p>Sean làm việc với các ngân hàng địa phương uy tín cho khoản vay thông thường, vay jumbo và vay dành cho người nước ngoài, có thể giới thiệu bạn ở bất kỳ giai đoạn nào.</p>',
    },
  },
  {
    slug: 'seller-guide-10-ways-to-prepare-your-home',
    englishTitle: 'Seller Guide: 10 Ways to Prepare Your Home for Market',
    vi: {
      title: 'Cẩm nang bán nhà: 10 cách chuẩn bị nhà trước khi rao bán',
      excerpt: 'Những bước đơn giản mà hiệu quả giúp nhà bán nhanh hơn và được giá hơn — từ dọn dẹp gọn gàng đến kiểm tra nhà trước khi rao.',
      content:
        '<p>Ấn tượng đầu tiên quyết định lời trả giá. Mười bước dưới đây luôn mang lại hiệu quả cao nhất trước khi bạn rao bán.</p><ol><li>Dọn gọn và cất bớt đồ cá nhân ở mọi phòng.</li><li>Lau dọn kỹ, kể cả cửa sổ và thảm.</li><li>Sơn mới màu trung tính ở những chỗ cần.</li><li>Sửa các hư hỏng nhỏ — vòi nước rỉ, cửa kẹt, bóng đèn cháy.</li><li>Làm đẹp mặt tiền với lớp phủ đất mới và lối vào sạch sẽ.</li><li>Làm sáng các phòng bằng ánh đèn ấm, đồng đều.</li><li>Trang trí các phòng chính: phòng khách, bếp, phòng ngủ chính.</li><li>Đặt lịch kiểm tra nhà trước khi rao bán.</li><li>Chuẩn bị giấy phép xây dựng, bảo hành và chi phí điện nước.</li><li>Đầu tư ảnh và video chuyên nghiệp.</li></ol><p>Với mỗi căn nhà nhận bán, Sean đều lập kế hoạch tiếp thị riêng — gồm tư vấn trang trí nhà và hình ảnh chuyên nghiệp.</p>',
    },
  },
  {
    slug: 'understanding-escrow-and-closing-costs-in-california',
    englishTitle: 'Understanding Escrow and Closing Costs in California',
    vi: {
      title: 'Hiểu về escrow và chi phí đóng hồ sơ khi mua bán nhà ở California',
      excerpt: 'Điều gì diễn ra trong escrow, ai trả khoản nào, và cách dự trù chi phí đóng hồ sơ khi bạn là người mua hay người bán.',
      content:
        '<p>Ở California, một công ty escrow trung lập giữ tiền và giấy tờ cho đến khi mọi điều kiện của giao dịch được đáp ứng. Một escrow thường kéo dài 30 ngày.</p><h2>Chi phí của người mua</h2><p>Dự trù khoảng 2–3% giá mua: phí ngân hàng, phí thẩm định, bảo hiểm title cho ngân hàng, phí escrow, thuế và bảo hiểm trả trước.</p><h2>Chi phí của người bán</h2><p>Người bán thường trả bảo hiểm title cho chủ nhà mới, thuế chuyển nhượng, phần phí escrow của mình và hoa hồng môi giới.</p><p>Mỗi giao dịch mỗi khác — Sean sẽ cùng bạn xem bảng ước tính số tiền thực nhận hoặc chi tiết chi phí đóng hồ sơ trước khi ký.</p>',
    },
  },
  {
    slug: 'first-time-buyer-programs-in-orange-county',
    englishTitle: 'First-Time Buyer Programs in Orange County',
    vi: {
      title: 'Chương trình hỗ trợ người mua nhà lần đầu tại Quận Cam',
      excerpt: 'Hỗ trợ tiền trả trước, khoản vay trả trước thấp và mẹo giúp căn nhà đầu tiên vừa túi tiền hơn.',
      content:
        '<p>Mua căn nhà đầu tiên ở Quận Cam có vẻ xa vời, nhưng nhiều chương trình có thể giúp bạn rút ngắn khoảng cách.</p><ul><li><strong>Khoản vay CalHFA</strong> kèm hỗ trợ tiền trả trước và chi phí đóng hồ sơ.</li><li><strong>Khoản vay FHA</strong> chỉ cần trả trước từ 3,5%.</li><li><strong>Khoản vay thông thường trả trước 3%</strong> cho người mua lần đầu đủ điều kiện.</li></ul><p>Điều kiện tùy vào thu nhập, tín dụng và căn nhà. Sean có thể giới thiệu bạn với các ngân hàng chuyên về chương trình cho người mua lần đầu.</p>',
    },
  },
  {
    slug: 'buying-a-home-in-california-as-a-foreign-national',
    englishTitle: 'Buying a Home in California as a Foreign National',
    vi: {
      title: 'Người nước ngoài mua nhà tại California: vay vốn, thuế và giấy tờ',
      excerpt: 'Vay vốn, thuế và giấy tờ người mua quốc tế cần chuẩn bị — cùng cách quản lý việc mua nhà từ nước ngoài.',
      content:
        '<p>Không cần quốc tịch Mỹ để sở hữu nhà tại California. Mỗi năm đều có người mua quốc tế mua nhà, thường trả tiền mặt hoặc dùng khoản vay dành cho người nước ngoài.</p><h2>Vay vốn</h2><p>Khoản vay cho người nước ngoài thường yêu cầu trả trước 25–40%, chứng minh thu nhập và tiền dự trữ. Một số ngân hàng chấp nhận báo cáo tín dụng quốc tế.</p><h2>Thuế</h2><p>Khi chủ nhà là người nước ngoài bán nhà, có thể bị khấu trừ thuế theo luật FIRPTA. Hãy làm việc với chuyên gia thuế am hiểu sở hữu xuyên quốc gia.</p><h2>Mua nhà từ xa</h2><p>Xem nhà qua video, ký điện tử và công chứng từ xa giúp bạn mua nhà mà không cần có mặt ở Mỹ trong mọi bước.</p><p>Bạn có kế hoạch định cư lâu dài? Sean hợp tác cùng Worldwide Path để có nguồn tư vấn về kế hoạch di trú.</p>',
    },
  },
  {
    slug: 'best-neighborhoods-for-vietnamese-families-in-orange-county',
    englishTitle: 'Best Neighborhoods for Vietnamese Families in Orange County',
    vi: {
      title: 'Những khu dân cư tốt nhất cho gia đình người Việt tại Quận Cam',
      excerpt: 'Từ Little Saigon đến các học khu hàng đầu của Irvine — những nơi gia đình người Mỹ gốc Việt thấy như ở nhà.',
      content:
        '<p>Quận Cam là nơi có cộng đồng người Mỹ gốc Việt đông nhất nước Mỹ. Dưới đây là những khu vực các gia đình hỏi nhiều nhất.</p><h2>Westminster &amp; Garden Grove</h2><p>Trái tim của Little Saigon — nhà hàng, chợ, chùa chiền và sinh hoạt cộng đồng, với nhà riêng giá tương đối dễ chịu.</p><h2>Fountain Valley &amp; Huntington Beach</h2><p>Đường phố ngoại ô yên tĩnh, trường học tốt, đi Little Saigon hay ra biển đều nhanh.</p><h2>Irvine &amp; Tustin</h2><p>Được ưa chuộng bởi các gia đình ưu tiên trường học hàng đầu và nhà mới.</p><p>Sean phục vụ khách hàng bằng tiếng Việt và tiếng Anh — hãy gọi hoặc nhắn tin để cùng bàn khu nào hợp với gia đình bạn.</p>',
    },
  },
  {
    slug: 'choosing-a-school-district-when-you-move-to-california',
    englishTitle: 'Choosing a School District When You Move to California',
    vi: {
      title: 'Chọn học khu khi chuyển đến California',
      excerpt: 'Ranh giới trường học ảnh hưởng đến giá nhà ra sao, và cách tìm hiểu học khu tại Quận Cam và vùng Bay Area.',
      content:
        '<p>Với nhiều gia đình chuyển đến, trường học quyết định cả quá trình tìm nhà. Ở California, địa chỉ nhà quyết định trường công lập con bạn được học.</p><h2>Cách tìm hiểu</h2><ul><li>Xác nhận ranh giới trường trực tiếp với học khu — mô tả trong tin rao bán có thể đã cũ.</li><li>Đến thăm trường và trò chuyện với phụ huynh trong khu.</li><li>Xem các chương trình học, không chỉ điểm thi.</li></ul><h2>Giá trị nhà</h2><p>Nhà trong các học khu hàng đầu như Irvine Unified, Palo Alto Unified và Cupertino Union thường giữ giá tốt và bán lại nhanh.</p>',
    },
  },
];
