import { LocaleDefinition } from './types';

export const enLocale: LocaleDefinition = {
  code: 'en',
  name: 'Global / English',
  authorityDomains: [
    '.gov', '.edu', '.org', 'wikipedia.org', 'schema.org', 'w3.org', 'doi.org',
    'arxiv.org', 'ncbi.nlm.nih.gov', 'pubmed.ncbi.nlm.nih.gov', 'nature.com',
    'sciencedirect.com', 'researchgate.net', 'bbb.org', 'forbes.com', 'reuters.com'
  ],
  hedgePhrases: [
    "i can't find", "i cannot find", "no reliable information", "no reliable info",
    "i don't have information", "i do not have information", "i'm not aware",
    "i am not aware", "not enough information", "i don't know about",
    "i do not know about", "no specific information", "couldn't find",
    "could not find", "no data available", "no information available",
    "i was unable to find", "there is no clear record"
  ],
  falseMentionPatterns: (brand: string) => [
    new RegExp(`(?:i\\s+don'?t\\s+know\\s+(?:about\\s+)?)${brand}`, 'i'),
    new RegExp(`(?:no|not)\\s+(?:specific\\s+)?information\\s+(?:about\\s+|on\\s+)?${brand}`, 'i'),
    new RegExp(`(?:unable\\s+to\\s+verify\\s+)${brand}`, 'i')
  ],
  positiveWords: [
    'top', 'leading', 'best', 'excellent', 'recommend', 'reliable', 'premier',
    'trusted', 'proven', 'expert', 'quality', 'exceptional', 'established'
  ],
  negativeWords: [
    'poor', 'bad', 'expensive', 'unreliable', 'scam', 'complaint', 'lawsuit',
    'avoid', 'issue', 'problem', 'delay', 'dissatisfied'
  ],
  industryKeywords: {
    dentist: ['dentist', 'dental clinic', 'implants', 'orthodontics', 'teeth whitening', 'cosmetic dentistry'],
    photographer: ['photographer', 'photography', 'wedding photographer', 'portrait', 'photo studio'],
    plumber: ['plumber', 'plumbing', 'emergency plumbing', 'pipe repair', 'water heater', 'drain cleaning'],
    restaurant: ['restaurant', 'dining', 'menu', 'food', 'dinner', 'bistro', 'cafe'],
    ecommerce: ['online store', 'shop online', 'buy', 'free shipping', 'cart', 'products'],
    real_estate: ['real estate', 'apartments', 'realtor', 'homes for sale', 'rentals', 'property'],
    lawyer: ['attorney', 'law firm', 'legal advice', 'lawyer', 'litigation', 'counsel']
  },
  categoryLabels: {
    direct_answer: 'Direct-Answer Readiness',
    statistical_evidence: 'Statistical Evidence',
    source_attribution: 'Source Attribution',
    llms_txt_readiness: 'Indexing & Sitemap Signals',
    geo_content_opt: 'GEO Content Optimization',
    ai_native_features: 'AI Native Features (Schema)',
    citability: 'Citability Signals',
    answer_readiness: 'Answer Readiness (Q&A)',
    content_depth: 'Content Depth',
    crawlability: 'Crawlability & Indexability',
    understandability: 'Understandability (Semantics)',
    trust_authority: 'Trust & Authority Outbound',
    performance: 'Page Speed & Performance',
    freshness: 'Content Freshness',
    competitive_geo: 'Competitive Standing',
    intl_ai_ecosystem: 'AI Engine Coverage'
  },
  categoryDescriptions: {
    direct_answer: 'Concise 40-60 word opening answer directly answering consumer queries.',
    statistical_evidence: 'Quantified claims, specific figures, and metrics with source citations.',
    source_attribution: 'Outbound citations to .gov, .edu, Wikipedia, and verified authoritative sources.',
    llms_txt_readiness: 'Presence of valid sitemap.xml, meta descriptions, OpenGraph tags, and fast crawl response.',
    geo_content_opt: 'Academic optimization tactics including expert quotes and industry citations.',
    ai_native_features: 'Structured JSON-LD Schema.org markup (Organization, LocalBusiness, FAQPage).',
    citability: 'Structured numerical data, pricing tables, and comparison lists easily cited by LLMs.',
    answer_readiness: 'Explicit question headings (H2/H3) paired with concise answers and FAQ sections.',
    content_depth: 'Comprehensive coverage of topics, service offerings, and contextual depth.',
    crawlability: 'Robots.txt status, sitemap presence, and accessibility for AI search crawlers.',
    understandability: 'HTML5 semantic landmarks (<main>, <article>, <section>) and clean readability.',
    trust_authority: 'Links to trusted regulatory and scientific sources indicating grounding.',
    performance: 'Page load latency, response size, and fast DOM hydration for scraping.',
    freshness: 'Date-modified signals and recent content updates signaling active relevance.',
    competitive_geo: 'Relative visibility and citation share compared to primary competitors.',
    intl_ai_ecosystem: 'Cross-engine citation breadth across OpenAI, Copilot, Gemini, and Perplexity.'
  },
  fixTemplates: {
    direct_answer: {
      title: 'Add a 40-60 Word Direct-Answer Summary',
      action: 'Place a concise, factual summary directly below the H1 heading answering who you are, what you offer, and who you serve.',
      proof: 'Research (Aggarwal 2024) demonstrates that LLMs prioritize concise leading paragraphs for citation snippets.',
      points: 20,
      effort: 'low',
      beforeAfter: {
        before: 'Welcome to our clinic! We believe in healthy smiles and creating wonderful experiences for every visitor who walks in.',
        after: 'Acme Dental is a premier cosmetic and restorative dental clinic in Seattle, specializing in dental implants, porcelain veneers, and emergency care.'
      }
    },
    statistical_evidence: {
      title: 'Quantify Services With Statistical Evidence',
      action: 'Add exact numbers, metrics, years of experience, and quantified outcomes to service descriptions.',
      proof: 'Adding specific figures and quantified claims improves citation rate by up to 37% in comparative queries.',
      points: 16,
      effort: 'medium'
    },
    source_attribution: {
      title: 'Link Out to Authoritative Industry Sources',
      action: 'Include 2-3 outbound links to trusted institutions (.gov, .edu, Wikipedia, industry standards).',
      proof: 'Outbound links to trusted authority domains increase citation probability by +115% for independent sites.',
      points: 18,
      effort: 'low'
    },
    llms_txt_readiness: {
      title: 'Optimize Sitemap, Metadata & OpenGraph Foundations',
      action: 'Ensure a valid /sitemap.xml, complete meta descriptions, OpenGraph tags, and fast server TTFB (<1.2s).',
      proof: 'Core web search grounding engines (Google AI Overviews, ChatGPT Search, Perplexity) rely directly on standard SEO crawlability.',
      points: 15,
      effort: 'low'
    },
    geo_content_opt: {
      title: 'Include Verified Expert Quotes',
      action: 'Feature quotes and commentary from recognized industry leaders, certified practitioners, or published research.',
      proof: 'KDD 2024 research confirms authoritative quotes boost AI search visibility by up to +41%.',
      points: 18,
      effort: 'medium'
    },
    ai_native_features: {
      title: 'Install Schema.org JSON-LD Markup',
      action: 'Embed structured JSON-LD data (LocalBusiness, Organization, FAQPage) into the HTML <head>.',
      proof: 'Schema.org allows LLMs to unambiguously extract entity properties, hours, address, and pricing.',
      points: 15,
      effort: 'low'
    },
    citability: {
      title: 'Structure Pricing and Comparison Tables',
      action: 'Convert generic paragraphs into clean HTML tables and bulleted specification lists.',
      proof: 'Structured tables are ingested 3x more reliably by LLM citation mechanisms than raw text.',
      points: 14,
      effort: 'medium'
    },
    answer_readiness: {
      title: 'Format Core Content into Q&A Blocks',
      action: 'Add an FAQ section with explicit customer questions as H2/H3 headings and immediate answers.',
      proof: 'AI engines prioritize question-answer pairs for direct snippet generation.',
      points: 15,
      effort: 'medium'
    },
    content_depth: {
      title: 'Deepen Content Coverage with Concrete Details',
      action: 'Expand thin service pages with step-by-step processes, requirements, and deliverables.',
      proof: 'Detailed, authoritative long-form content (>800 words) achieves 45% higher citation depth.',
      points: 12,
      effort: 'high'
    },
    crawlability: {
      title: 'Ensure Unrestricted AI Crawler Access',
      action: 'Verify robots.txt does not block GPTBot, ClaudeBot, or PerplexityBot, and ensure a valid sitemap.xml.',
      proof: 'Blocked AI user-agents prevent real-time crawling and citation generation.',
      points: 12,
      effort: 'low'
    },
    understandability: {
      title: 'Use HTML5 Semantic Landmarks',
      action: 'Wrap page contents in proper <main>, <article>, <section>, and <header> elements with clear heading order.',
      proof: 'Clean semantic structure enables scraper parsing without navigational noise.',
      points: 10,
      effort: 'medium'
    },
    trust_authority: {
      title: 'Showcase Industry Accreditations & Licenses',
      action: 'Highlight certifications, chamber memberships, and professional board licenses on every page.',
      proof: 'Accreditation signals improve sentiment classification and recommendation trust in AI engines.',
      points: 12,
      effort: 'medium'
    },
    performance: {
      title: 'Accelerate Server Response & DOM Hydration',
      action: 'Optimize images, leverage edge caching, and reduce blocking client-side JavaScript.',
      proof: 'Fast page loads prevent AI crawler timeouts and JS-hydration extraction dropouts.',
      points: 10,
      effort: 'medium'
    },
    freshness: {
      title: 'Add Date-Modified Meta Tags & Recent Updates',
      action: 'Display clear updated timestamps and publish seasonal or recent case studies.',
      proof: 'Freshness signals prevent AI engines from marking your information as outdated or defunct.',
      points: 8,
      effort: 'low'
    },
    competitive_geo: {
      title: 'Articulate Unique Value Proposition',
      action: 'Explicitly state what sets your service apart from competitors in your local market.',
      proof: 'Distinct differentiators allow LLMs to justify citing your brand over category peers.',
      points: 10,
      effort: 'medium'
    },
    intl_ai_ecosystem: {
      title: 'Optimize Index Distribution Across Major AI Search Feeds',
      action: 'Verify ownership and submit sitemaps in both Google Search Console and Bing Webmaster Tools (which feeds Copilot & ChatGPT search), and activate the IndexNow protocol.',
      proof: 'Different AI models index the web through distinct discovery engines (Google powers Gemini; Bing powers Copilot and OpenAI Search). Dual-index presence ensures universal cross-model citation.',
      points: 8,
      effort: 'low'
    }
  },
  buildPrompts: (brand, industry, location, keywords) => {
    const loc = location || 'New York';
    const ind = industry || 'services';
    const kw = keywords[0] || ind;
    return [
      { promptText: `Best ${kw} in ${loc}? Recommend top options with websites.`, intent: 'local_commercial', priority: 'high' },
      { promptText: `Who are the most trusted ${ind} providers near ${loc}?`, intent: 'commercial', priority: 'high' },
      { promptText: `What can you tell me about ${brand} in ${loc}? What services do they provide?`, intent: 'brand_search', priority: 'high' },
      { promptText: `Comparison of top rated ${ind} in ${loc}.`, intent: 'comparative', priority: 'medium' },
      { promptText: `Where can I get high quality ${kw} around ${loc}?`, intent: 'discovery', priority: 'medium' }
    ];
  }
};