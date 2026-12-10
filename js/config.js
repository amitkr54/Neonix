/**
 * Neonix — Single Source of Truth Configuration
 * Edit your business details, pricing, active offer dates, and catalog here.
 * Every HTML page reads directly from window.NEON_CONFIG.
 */
window.NEONIX_VERSION = "1.9.45";
if (window.console) console.info("%cNeonix site v" + window.NEONIX_VERSION, "color:#00e0ff;font-weight:bold");

window.NEON_CONFIG = {
  version: "1.9.45",
  brand: "Neonix",
  shortBrand: "Neonix",
  domain: "https://neon.signageworks.in",
  parentDomain: "https://signageworks.in",
  tagline: "Light Up Your World — Custom LED Neon Signs Crafted for Homes, Weddings, Cafes & Brands in Delhi NCR",

  // Contact & Workshop Details — update these before publishing
  whatsapp: "919958657208", // International format without '+'
  phoneDisplay: "+91 99586 57208",
  phoneHref: "+919958657208",
  email: "pankaj_thakur87@yahoo.com",
  address: "Home delivery across Delhi NCR (service-area business)",
  googleProfileUrl: "https://maps.app.goo.gl/ajvf7yYuDsWxHnzJ8",
  hours: "Mon – Sat, 10:00 AM – 7:00 PM IST",
  gstNote: "Neonix by SignageWorks · GST invoice available on request for business orders.",

  // Analytics (set ga4Id to your "G-..." Measurement ID to enable tracking)
  analytics: {
    ga4Id: "",
  },

  // Consistent Store Policies (used across Home, Designer, FAQ, Shipping, Returns, Terms)
  deliveryTime: "2–3 business days (Delhi NCR) · 4–7 business days (Pan-India)",
  dispatchTime: "1–2 working days fabrication + Free insured courier delivery across India",
  shipping: "Free Pan-India Delivery",
  shippingFee: 0,
  paymentGateway: "slice", // "slice" (Cloudflare Pages Function /api/create-payment) or "razorpay"
  razorpayKeyId: "", // Optional fallback if using Razorpay instead of Slice
  warranty:
    "24-month manufacturer warranty on indoor 12V LED neon signs and power adapters (6-month warranty on IP65 outdoor signs)",
  returns:
    "Custom-made neon signs are crafted to order and are non-returnable for change of mind. If your sign arrives damaged or defective, report it with unboxing photos/video within 48 hours of delivery for a free repair or replacement.",
  cancellations:
    "Orders can be cancelled or modified within 12 hours of confirmation, before fabrication begins.",
  lifespan: "50,000+ rated hours on low-voltage 12V flexible LED neon",
  paymentNote:
    "Pay 100% online via UPI, Cards, or Netbanking (Slice), or choose 50% advance online with 50% balance on delivery.",

  // Date-gated promotional banner (only renders when enabled === true AND today is inside [startDate, endDate])
  offer: {
    enabled: false,
    text: "Custom Order Bonus: Free Wireless Dimmer Remote Included",
    code: "",
    startDate: "2026-12-01",
    endDate: "2026-12-31",
  },

  // Designer Pricing Rules (INR)
  pricing: {
    sizes: [
      {
        id: "small",
        label: "Small",
        desc: "Compact signs for desks, shelves & smaller spaces",
        basePrice: 2000,
        perChar: 200,
        letterWidthIn: 3,
        heightIn: 10,
        minLetterIn: 2.5,
      },
      {
        id: "medium",
        label: "Medium",
        desc: "Balanced size for rooms, cafes & studios",
        basePrice: 2000,
        perChar: 300,
        letterWidthIn: 4,
        heightIn: 13,
        minLetterIn: 3.3,
      },
      {
        id: "large",
        label: "Large",
        desc: "Larger displays for storefronts & statement walls",
        basePrice: 2000,
        perChar: 400,
        letterWidthIn: 5,
        heightIn: 15,
        minLetterIn: 4.2,
      },
    ],
    backboards: [
      { id: "cut", label: "Cut to Shape", extraPrice: 0 },
      { id: "rectangle", label: "Rectangle Acrylic", extraPrice: 0 },
    ],
    // Tube thickness (industry standard LED neon flex: 6mm classic, 8mm bold). Pricing to be set later.
    tubes: [
      { id: "classic", label: "Classic 6mm", mm: 6, extraPrice: 0, thin: 1 },
      { id: "bold", label: "Bold 8mm", mm: 8, extraPrice: 0, thin: 0 },
    ],
    backingColors: [
      { id: "clear", label: "Clear Acrylic", extraPrice: 0 },
    ],
    // Optional add-ons (checkboxes in the designer). Base sign = indoor 12V + wall studs, both included.
    // Add-ons with the same "group" are mutually exclusive (pick one).
    // "percent" = % of the sign price (higher of character / area price, before icon and chain); otherwise flat extraPrice.
    addons: [
      { id: "outdoor", label: "Outdoor Waterproof (IP65)", desc: "Weatherproof build for shopfronts & balconies", percent: 50, extraPrice: 0 },
      { id: "hanging", group: "mount", label: "Stainless Hanging Chain Kit", desc: "Hang the sign from ceiling or wall", extraPrice: 199 },
    ],
    includedNote: "Included: indoor 12V LED neon, power adapter & wall mounting studs",
    // Designer limits (inches): smallest letter height and largest ACRYLIC PANEL the editor allows (8 ft x 4 ft = largest sheet available)
    limits: { minLetterIn: 0, minSmallestLetterIn: 2.5, maxWidthIn: 96, maxHeightIn: 48 },
    // minSmallestLetterIn is the global minimum visible glyph height, in inches.
    // Add minLetterIn to an individual font only when that font needs a stricter manufacturing minimum.
    // Hybrid pricing: sign price = the HIGHER of
    //   A) basePrice + characters x perChar   (per size, spaces not counted)
    //   B) width x height (each rounded UP to next 0.5 ft, min 1 ft) x sqFtRate   (internal billing only, no minimum)
    sqFtRate: 1500,
    // Workshop rules for the smallest size each icon can be bent (used with js/icon-limits.js).
    // Check these against your neon flex data sheet and change them if your workshop differs.
    iconMake: {
      cutMm: 25, // shortest lit piece (12V flex cut mark; 10 if you stock 1 cm cut flex)
      gapMm: 3, // clear space between two tubes
      bendRadiusMm: { 6: 8, 8: 11 }, // tightest curve, per tube thickness (workshop makes full circles about 16 mm across with 6 mm tube)
      minArtIn: 3, // no icon artwork shorter than this, however simple
    },
    iconPrice: 399,
    iconWidthIn: 6,
  },

  // Custom Neon Fonts (loaded locally from ./fonts/)
  fonts: [
    { id: "RomanceDelighterBold", label: "Romance Delighter Bold", family: "RomanceDelighterBold", style: "Bold Script" },
    { id: "Sacramento", label: "Sacramento", family: "Sacramento", style: "Signature Script" },
    { id: "DancingScriptSemiBold", label: "Dancing Script", family: "DancingScriptSemiBold", style: "SemiBold Script" },
    { id: "Freeflow", label: "Freeflow", family: "Freeflow", style: "Signature Script" },
    { id: "Harmonia", label: "Harmonia", family: "Harmonia", style: "Handwriting" },
    { id: "Vintage", label: "Vintage", family: "Vintage", style: "Vintage Script" },
    { id: "VenetianCN", label: "Venetian", family: "VenetianCN", style: "Calligraphy Script" },
    { id: "Acoustica", label: "Acoustica", family: "Acoustica", style: "Decorative Script" },
    { id: "SegoeScript", label: "Segoe Script", family: "SegoeScript", style: "Handwriting" },
    { id: "NewCursiveCN", label: "NewCursive", family: "NewCursiveCN", style: "Cursive Script" },
    { id: "BrittanySignature", label: "Brittany Signature", family: "BrittanySignature", style: "Signature Script" },
    { id: "Boarding", label: "Boarding", family: "Boarding", style: "Handwritten Script" },
    { id: "GreenworldCN", label: "Greenworld", family: "GreenworldCN", style: "Brush Script" },
    { id: "Geraldyne", label: "Geraldyne", family: "Geraldyne", style: "Elegant Script" },
    { id: "AlexBrush", label: "Alex Brush", family: "AlexBrush", style: "Calligraphy Script" },
    { id: "Bayshore", label: "Bayshore", family: "Bayshore", style: "Monoline Script" },
    { id: "AlluraRegular", label: "Allura", family: "AlluraRegular", style: "Wedding Script" },
    { id: "NickainleyNormal", label: "Nickainley", family: "NickainleyNormal", style: "Vintage Script" },
    { id: "Callifornia", label: "Callifornia", family: "Callifornia", style: "Signature Script" },
    { id: "ArchitectsDaughter", label: "Architects", family: "ArchitectsDaughter", style: "Hand Print" },
    { id: "Vibur", label: "Vibur", family: "Vibur", style: "Casual Handwriting" },
    { id: "Melon", label: "Melon", family: "Melon", style: "Monoline Handwriting" },
    { id: "Eighties", label: "Eighties", family: "Eighties", style: "Bold Brush Script" },
    { id: "TheBigMarker", label: "Big Marker", family: "TheBigMarker", style: "Street Brush" },
    { id: "Cosmodrome", label: "Cosmodrome", family: "Cosmodrome", style: "Tech Display" },
    { id: "PoiretOneRegular", label: "Poiret One", family: "PoiretOneRegular", style: "Art Deco" },
  ],

  // 12 LED Tube Colors (tuned for dark neon studio preview)
  colors: [
    { id: "cool-white", name: "White", r: 253, g: 255, b: 255, hex: "#FDFFFF" },
    { id: "hot-pink", name: "Pink", r: 232, g: 10, b: 128, hex: "#E80A80" },
    { id: "green", name: "Green", r: 2, g: 154, b: 71, hex: "#029A47" },
    { id: "royal-blue", name: "Blue", r: 0, g: 0, b: 255, hex: "#0000FF" },
    { id: "purple", name: "Purple", r: 131, g: 80, b: 152, hex: "#835098" },
    { id: "orange", name: "Orange", r: 239, g: 122, b: 30, hex: "#EF7A1E" },
    { id: "ice-blue", name: "Light Blue", r: 99, g: 192, b: 211, hex: "#63C0D3" },
    { id: "warm-white", name: "Warm White", r: 239, g: 224, b: 202, hex: "#EFE0CA" },
    { id: "red", name: "Red", r: 227, g: 30, b: 35, hex: "#E31E23" },
    { id: "yellow", name: "Yellow", r: 255, g: 238, b: 1, hex: "#FFEE01" },
  ],

  // Optional Neon Icons (loaded locally from ./images/logos/)
  icons: [
    { id: "", name: "No Icon", file: "" },
    { id: "heart", name: "Heart / Love", file: "heart.png" },
    { id: "om", name: "Om", file: "om.png" },
    { id: "diya", name: "Diya (Diwali lamp)", file: "diya.png" },
    { id: "star", name: "Star", file: "star.png" },
    { id: "crown", name: "Crown", file: "crown.png" },
    { id: "hash", name: "Hashtag #", file: "hash.png" },
    { id: "pizza", name: "Pizza Slice", file: "pizza.png" },
    { id: "burger", name: "Burger", file: "burger.png" },
    { id: "coffee", name: "Coffee Cup", file: "coffee.png" },
    { id: "fork-knife", name: "Fork & Knife", file: "fork-knife.png" },
    { id: "wine", name: "Wine Glass", file: "wine.png" },
    { id: "cocktail", name: "Cocktail", file: "cocktail.png" },
    { id: "beer", name: "Beer Mug", file: "beer.png" },
    { id: "ice-cream", name: "Ice Cream", file: "ice-cream.png" },
    { id: "chai", name: "Chai Glass", file: "chai.png" },
    { id: "momo", name: "Momo", file: "momo.png" },
    { id: "cake", name: "Birthday Cake", file: "cake.png" },
    { id: "scissors", name: "Scissors", file: "scissors.png" },
    { id: "lipstick", name: "Lipstick", file: "lipstick.png" },
    { id: "camera", name: "Camera", file: "camera.png" },
    { id: "ice-cream-cone", name: "Ice Cream Cone (soft serve)", file: "ice-cream-cone.png" },
    { id: "sub", name: "Sub Sandwich", file: "sub.png" },
    { id: "milkshake", name: "Milkshake", file: "milkshake.png" },
    { id: "fries", name: "French Fries", file: "fries.png" },
    { id: "salad", name: "Salad Bowl", file: "salad.png" },
    { id: "combo-burger-fries", name: "Burger + Fries", file: "combo-burger-fries.png", items: 2, widthIn: 11 },
    { id: "combo-burger-shake", name: "Burger + Milkshake", file: "combo-burger-shake.png", items: 2, widthIn: 11 },
    { id: "combo-pizza-beer", name: "Pizza + Beer", file: "combo-pizza-beer.png", items: 2, widthIn: 12 },
    { id: "combo-coffee-cake", name: "Coffee + Cake", file: "combo-coffee-cake.png", items: 2, widthIn: 11 },
    { id: "combo-icecream-shake", name: "Ice Cream + Milkshake", file: "combo-icecream-shake.png", items: 2, widthIn: 9 },
    { id: "combo-sub-salad", name: "Sub + Salad", file: "combo-sub-salad.png", items: 2, widthIn: 15 },
    { id: "combo-chai-momo", name: "Chai + Momo", file: "combo-chai-momo.png", items: 2, widthIn: 10 },
    { id: "combo-fast-food", name: "Burger + Fries + Milkshake", file: "combo-fast-food.png", items: 3, widthIn: 16 },
    { id: "combo-cafe-sweets", name: "Coffee + Cake + Ice Cream", file: "combo-cafe-sweets.png", items: 3, widthIn: 15 },
    { id: "combo-bar-trio", name: "Beer + Cocktail + Wine", file: "combo-bar-trio.png", items: 3, widthIn: 14 },
    { id: "combo-lunch", name: "Sub + Salad + Milkshake", file: "combo-lunch.png", items: 3, widthIn: 18 },
  ],

  // Pure dark background for Custom Neon Designer (no wall photo)
  darkStageWall: "",

  // Story-style Category Circles (Home & Shop)
  categories: [
    { id: "All", links: [["our-work.html", "See all our work"]], label: "Shop All", image: "images/cats/all.jpg" },
    { id: "Wedding & Events", links: [["wedding-neon-signs-delhi.html", "View wedding signs"]], label: "Wedding", image: "images/cats/wedding-events.jpg" },
    { id: "Cafe & Bar", links: [["restaurant-neon-signs.html", "View restaurant, cafe & bar signs"]], label: "Restaurant & Cafe", image: "images/cats/cafe-bar.jpg" },
    { id: "Salon & Beauty", links: [["salon-neon-signs.html", "View salon signs"]], label: "Salon", image: "images/cats/salon-beauty.jpg" },
    { id: "Business & Retail", links: [["contact.html", "Request custom logo quote"], ["restaurant-neon-signs.html", "View cafe & bar signs"]], label: "Business", image: "images/cats/business-retail.jpg" },
    { id: "Home Decor", links: [["bedroom-neon-signs.html", "View home signs"]], label: "Home Decor", image: "images/cats/home-decor.jpg" },
    { id: "Spiritual", links: [["spiritual-neon-signs.html", "View spiritual signs"]], label: "Spiritual", image: "images/spiritual/om-namah-shivaya-meditation.jpg" },
  ],

  // Pre-made Shop Catalog (edit prices, sizes, categories or add your own products)
  products: [
    {
      id: "wedding-hashtag-backdrop",
      page: "wedding-hashtag-neon-sign.html",
      name: "Wedding Hashtag Neon Sign",
      category: "Wedding & Events",
      price: 4499,
      size: '30" × 9"',
      color: "Pink",
      image: "images/products/wedding-hashtag-neon-sign.jpg",
      alt: "Pink wedding hashtag neon sign displayed among flowers",
      description:
        "Custom couple hashtag in pink script for mandap, sangeet, reception and photo corners.",
      featured: true,
      preset: { text: "#YourWedding", font: "AlluraRegular", color: "hot-pink", icon: "hash", size: "large" },
    },
    {
      id: "cafe-coffee-house-round",
      page: "cheers-neon-sign.html",
      name: "Cheers Wine Glasses Neon Sign",
      category: "Cafe & Bar",
      price: 5299,
      size: '24" × 24"',
      color: "Light Blue & Warm White",
      image: "images/products/cheers-neon-sign.jpg",
      alt: "Cheers neon sign with two wine glasses",
      description:
        "Two wine glasses with Cheers lettering, for a bar counter or cafe wall.",
      featured: true,
      preset: { text: "Cheers!", font: "Bayshore", color: "warm-white", icon: "", size: "medium" },
    },
    {
      id: "salon-custom-logo-sign",
      page: "beauty-parlour-neon-sign.html",
      name: "Beauty Parlour Neon Sign",
      category: "Salon & Beauty",
      price: 4999,
      size: '24" × 24"',
      color: "Pink & Blue",
      image: "images/products/beauty-parlour-neon-sign.jpg",
      alt: "Pink Beauty Parlour neon sign with blue lips",
      description:
        "Beauty parlour lettering in pink with blue lips artwork.",
      featured: true,
      preset: { text: "Beauty\nParlour", font: "AlluraRegular", color: "hot-pink", icon: "", size: "medium" },
    },
    {
      id: "mirror-acrylic-monogram",
      page: "round-logo-neon-sign.html",
      name: "Round Shop Logo Neon Sign",
      category: "Business & Retail",
      price: 5999,
      size: '22" × 22"',
      color: "Pink",
      image: "images/products/round-logo-neon-sign.jpg",
      alt: "Pink round shop logo neon sign",
      description:
        "Round logo sign with shop name and product artwork. Photo shows one made for a customer.",
      featured: true,
      preset: { text: "Your Shop", font: "PoiretOneRegular", color: "hot-pink", icon: "", size: "medium" },
    },
    {
      id: "cafelux-handle-sign",
      page: "business-name-neon-sign.html",
      name: "Business Name Wall Neon Sign",
      category: "Cafe & Bar",
      price: 3699,
      size: '26" × 10"',
      color: "White",
      image: "images/products/business-name-neon-sign.jpg",
      alt: "White script business neon sign installed on a green wall",
      description:
        "Your business name or line in white script, mounted on a feature wall. Photo shows one made for a customer.",
      featured: true,
      preset: { text: "Your Brand", font: "Callifornia", color: "cool-white", icon: "", size: "medium" },
    },
    {
      id: "floral-custom-quote",
      page: "good-vibes-neon-sign.html",
      name: "Good Vibes Only Neon Sign",
      category: "Home Decor",
      price: 3299,
      size: '18" × 18"',
      color: "Pink",
      image: "images/products/good-vibes-neon-sign.jpg",
      alt: "Pink Good Vibes Only script neon sign",
      description:
        "Good Vibes Only in pink script, for bedrooms, studios and hangout walls.",
      featured: false,
      preset: { text: "Good Vibes\nOnly", font: "PoiretOneRegular", color: "hot-pink", icon: "", size: "medium" },
    },
    {
      id: "custom-retail-logo-3d",
      page: "shop-lettering-neon-sign.html",
      name: "Shop Lettering Neon Sign",
      category: "Business & Retail",
      price: 6499,
      size: '32" × 12"',
      color: "Red",
      image: "images/products/shop-lettering-neon-sign.jpg",
      alt: "Red block-letter shop neon sign",
      description:
        "Bold block lettering for a shop counter or display wall.",
      featured: true,
      preset: { text: "YOUR SHOP", font: "Cosmodrome", color: "red", icon: "", size: "large" },
    },
    {
      id: "om-namah-shivaya",
      page: "om-namah-shivaya-neon-sign.html",
      name: "Om Namah Shivaya Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: '24" (custom sizes)',
      color: "Warm White & Ice Blue",
      image: "images/spiritual/om-namah-shivaya-meditation.jpg",
      alt: "Om Namah Shivaya Neon Sign lifestyle concept",
      description:
        "Warm-white Om paired with ice-blue Devanagari mantra lettering for meditation rooms and quiet corners.",
      featured: false,
      preset: { text: "Om", font: "PoiretOneRegular", color: "warm-white", icon: "om", size: "medium" },
    },
    {
      id: "jai-shri-ram",
      page: "jai-shri-ram-neon-sign.html",
      name: "Jai Shri Ram Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: '24" (custom sizes)',
      color: "Warm White & Saffron",
      image: "images/spiritual/jai-shri-ram-neon.jpg",
      alt: "Jai Shri Ram Neon Sign lifestyle concept",
      description:
        "Devotional Devanagari lettering concept with bow-and-arrow artwork for pooja rooms and home temples.",
      featured: false,
      preset: { text: "Jai Shri Ram", font: "PoiretOneRegular", color: "warm-white", icon: "", size: "medium" },
    },
    {
      id: "sweet-dreams-neon-sign",
      page: "sweet-dreams-neon-sign.html",
      name: "Sweet Dreams Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Warm White",
      image: "images/catalog/bedroom/sweet-dreams-neon-sign.jpg",
      alt: "Sweet Dreams Neon Sign design preview",
      description:
        "Warm-white Sweet Dreams script paired with a single-line crescent moon outline for calm bedrooms.",
      featured: false,
      preset: {"text": "Sweet\nDreams", "font": "AlluraRegular", "color": "warm-white", "icon": "", "size": "medium"},
    },
    {
      id: "gamer-zone-neon-sign",
      page: "gamer-zone-neon-sign.html",
      name: "Gamer Zone Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Cyan & Purple-Pink",
      image: "images/catalog/bedroom/gamer-zone-neon-sign.jpg",
      alt: "Gamer Zone Neon Sign design preview",
      description:
        "Cyan-blue controller outline above purple-pink GAMER ZONE lettering for gaming desks and streaming rooms.",
      featured: false,
      preset: {"text": "GAMER ZONE", "font": "Cosmodrome", "color": "ice-blue", "icon": "", "size": "medium"},
    },
    {
      id: "good-night-neon-sign",
      page: "good-night-neon-sign.html",
      name: "Good Night Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Warm White & Ice Blue",
      image: "images/catalog/bedroom/good-night-neon-sign.jpg",
      alt: "Good Night Neon Sign design preview",
      description:
        "Ice-blue puffy cloud outline above warm-white good night script for restful bedroom walls.",
      featured: false,
      preset: {"text": "good night", "font": "AlluraRegular", "color": "warm-white", "icon": "", "size": "medium"},
    },
    {
      id: "home-sweet-home-neon-sign",
      page: "home-sweet-home-neon-sign.html",
      name: "Home Sweet Home Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Warm White & Pink-Red",
      image: "images/catalog/bedroom/home-sweet-home-neon-sign.jpg",
      alt: "Home Sweet Home Neon Sign design preview",
      description:
        "Warm-white Home Sweet Home script with a minimalist pitched roof and red-pink heart outline.",
      featured: false,
      preset: {"text": "Home Sweet\nHome", "font": "AlluraRegular", "color": "warm-white", "icon": "heart", "size": "medium"},
    },
    {
      id: "focus-study-neon-sign",
      page: "focus-study-neon-sign.html",
      name: "Focus Study Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "20\" (custom sizes)",
      color: "Warm White & Ice Blue",
      image: "images/catalog/bedroom/focus-study-neon-sign.jpg",
      alt: "Focus Study Neon Sign design preview",
      description:
        "Ice-blue open book outline above warm-white Focus script for study nooks and home offices.",
      featured: false,
      preset: {"text": "Focus", "font": "Callifornia", "color": "warm-white", "icon": "", "size": "medium"},
    },
    {
      id: "stay-magical-neon-sign",
      page: "stay-magical-neon-sign.html",
      name: "Stay Magical Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Soft Pink & Warm White",
      image: "images/catalog/bedroom/stay-magical-neon-sign.jpg",
      alt: "Stay Magical Neon Sign design preview",
      description:
        "Soft pink Stay Magical script paired with a warm-white four-point star outline for dreamy bedrooms.",
      featured: false,
      preset: {"text": "Stay\nMagical", "font": "AlluraRegular", "color": "hot-pink", "icon": "star", "size": "medium"},
    },
    {
      id: "music-vibes-neon-sign",
      page: "music-vibes-neon-sign.html",
      name: "Music Vibes Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Cyan & Purple-Pink",
      image: "images/catalog/bedroom/music-vibes-neon-sign.jpg",
      alt: "Music Vibes Neon Sign design preview",
      description:
        "Cyan-blue eighth-note outline paired with purple-pink Music Vibes script for music corners and studios.",
      featured: false,
      preset: {"text": "Music\nVibes", "font": "Bayshore", "color": "hot-pink", "icon": "", "size": "medium"},
    },
    {
      id: "dream-big-nursery-neon-sign",
      page: "dream-big-nursery-neon-sign.html",
      name: "Dream Big Cloud Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "22\" (custom sizes)",
      color: "Warm White",
      image: "images/catalog/bedroom/dream-big-nursery-neon-sign.jpg",
      alt: "Dream Big Cloud Neon Sign design preview",
      description:
        "Warm-white puffy cloud and star outline above Dream Big script for nurseries and kids bedrooms.",
      featured: false,
      preset: {"text": "Dream Big", "font": "AlluraRegular", "color": "warm-white", "icon": "star", "size": "medium"},
    },
    {
      id: "always-and-forever-neon-sign",
      page: "always-and-forever-neon-sign.html",
      name: "Always & Forever Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "26\" (custom sizes)",
      color: "Warm White & Pink-Red",
      image: "images/catalog/bedroom/always-and-forever-neon-sign.jpg",
      alt: "Always & Forever Neon Sign design preview",
      description:
        "Warm-white Always & Forever cursive script with a pink-red heart outline for couples bedrooms.",
      featured: false,
      preset: {"text": "Always &\nForever", "font": "AlluraRegular", "color": "warm-white", "icon": "heart", "size": "medium"},
    },
    {
      id: "chill-zone-neon-sign",
      page: "chill-zone-neon-sign.html",
      name: "Chill Zone Neon Sign",
      category: "Home Decor",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Ice Blue & Hot Pink",
      image: "images/catalog/bedroom/chill-zone-neon-sign.jpg",
      alt: "Chill Zone Neon Sign design preview",
      description:
        "Ice-blue headphones outline above hot-pink CHILL ZONE lettering for lounges and hangout corners.",
      featured: false,
      preset: {"text": "CHILL ZONE", "font": "Cosmodrome", "color": "hot-pink", "icon": "", "size": "medium"},
    },
    {
      id: "shree-ganesh-neon-sign",
      page: "shree-ganesh-neon-sign.html",
      name: "Shree Ganesh Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Orange & Red",
      image: "images/spiritual/shree-ganesh-neon.jpg",
      alt: "Shree Ganesh Neon Sign design preview",
      description:
        "Orange Devanagari \u0936\u094d\u0930\u0940 \u0917\u0923\u0947\u0936 lettering beneath a red swastika outline for home mandirs and entrances.",
      featured: false,
      preset: {"text": "Shree Ganesh", "font": "PoiretOneRegular", "color": "orange", "icon": "", "size": "medium"},
    },
    {
      id: "jai-mata-di-neon-sign",
      page: "jai-mata-di-neon-sign.html",
      name: "Jai Mata Di Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Red, Orange & Pink",
      image: "images/spiritual/jai-mata-di-neon.jpg",
      alt: "Jai Mata Di Neon Sign design preview",
      description:
        "Red Devanagari \u091c\u092f \u092e\u093e\u0924\u093e \u0926\u0940 lettering with an orange trishul and pink lotus outline for home temples.",
      featured: false,
      preset: {"text": "Jai Mata Di", "font": "PoiretOneRegular", "color": "red", "icon": "", "size": "medium"},
    },
    {
      id: "jai-hanuman-lettering-neon-sign",
      page: "jai-hanuman-lettering-neon-sign.html",
      name: "Jai Hanuman Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Orange & Red",
      image: "images/spiritual/jai-hanuman-lettering-neon.jpg",
      alt: "Jai Hanuman Neon Sign design preview",
      description:
        "Saffron-orange Devanagari \u091c\u092f \u0939\u0928\u0941\u092e\u093e\u0928 lettering paired with a red gada outline for pooja rooms.",
      featured: false,
      preset: {"text": "Jai Hanuman", "font": "PoiretOneRegular", "color": "orange", "icon": "", "size": "medium"},
    },
    {
      id: "mahadev-trishul-neon-sign",
      page: "mahadev-trishul-neon-sign.html",
      name: "Mahadev Trishul Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Blue, Orange & White",
      image: "images/spiritual/mahadev-trishul-neon.jpg",
      alt: "Mahadev Trishul Neon Sign design preview",
      description:
        "Blue Devanagari \u092e\u0939\u093e\u0926\u0947\u0935 lettering with an orange trishul, damru and white crescent moon outline.",
      featured: false,
      preset: {"text": "Mahadev", "font": "PoiretOneRegular", "color": "ice-blue", "icon": "", "size": "medium"},
    },
    {
      id: "radhe-krishna-lettering-neon-sign",
      page: "radhe-krishna-lettering-neon-sign.html",
      name: "Radhe Krishna Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: "24\" (custom sizes)",
      color: "Pink, Orange & Green",
      image: "images/spiritual/radhe-krishna-neon.jpg",
      alt: "Radhe Krishna Neon Sign design preview",
      description:
        "Pink Devanagari \u0930\u093e\u0927\u0947 \u0915\u0943\u0937\u094d\u0923 lettering beneath an orange bansuri flute and green peacock feather outline.",
      featured: false,
      preset: {"text": "Radhe Krishna", "font": "PoiretOneRegular", "color": "hot-pink", "icon": "", "size": "medium"},
    },
    {
      id: "om-sai-ram-neon-sign",
      page: "om-sai-ram-neon-sign.html",
      name: "Om Sai Ram Neon Sign",
      category: "Spiritual",
      price: 5499,
      size: "22\" (custom sizes)",
      color: "Orange & Warm White",
      image: "images/spiritual/om-sai-ram-neon.jpg",
      alt: "Om Sai Ram Neon Sign design preview",
      description:
        "Orange Om symbol above warm-white Devanagari \u0938\u093e\u0908 \u0930\u093e\u092e lettering for calm pooja spaces.",
      featured: false,
      preset: {"text": "Sai Ram", "font": "PoiretOneRegular", "color": "warm-white", "icon": "om", "size": "medium"},
    },
    {
      id: "custom-neon-sign",
      page: "custom-neon-package.html",
      name: "Custom LED Neon Sign (Personalised Text)",
      category: "Home Decor",
      price: 3200,
      size: '18" to 36" (Small / Medium / Large)',
      color: "10 Neon Colours",
      image: "images/walls/hero-banner.jpg",
      alt: "Custom LED Neon Sign glowing in blue, pink and warm yellow",
      description:
        "Order a custom LED neon sign with your own wording, size package, and colour. Free Pan-India delivery.",
      featured: true,
      preset: { text: "Your Name", font: "AlluraRegular", color: "hot-pink", icon: "", size: "medium" },
    },
  ],
};