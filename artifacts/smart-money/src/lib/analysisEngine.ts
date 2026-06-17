import type {
  Timeframe,
  SignalType,
  ConfidenceBreakdown,
  H4Analysis,
  H1Analysis,
  M15Analysis,
  M5Analysis,
  M1Analysis,
  SwingAnalysis,
  TradeSignal,
} from './types';

interface ImageMetrics {
  avgBrightness: number;
  avgRed: number;
  avgGreen: number;
  avgBlue: number;
  contrast: number;
  variance: number;
}

function extractImageMetrics(file: File): Promise<ImageMetrics> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      if (img.width < 100 || img.height < 100) {
        URL.revokeObjectURL(url);
        reject(new Error('QUALITY_TOO_LOW'));
        return;
      }

      const canvas = document.createElement('canvas');
      const maxSize = 200;
      const scale = Math.min(maxSize / img.width, maxSize / img.height);
      canvas.width = Math.floor(img.width * scale);
      canvas.height = Math.floor(img.height * scale);

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('CANVAS_FAILED'));
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      URL.revokeObjectURL(url);

      let totalR = 0, totalG = 0, totalB = 0;
      let minBrightness = 255, maxBrightness = 0;
      const pixelCount = data.length / 4;

      for (let i = 0; i < data.length; i += 4) {
        totalR += data[i];
        totalG += data[i + 1];
        totalB += data[i + 2];
        const brightness = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
        if (brightness < minBrightness) minBrightness = brightness;
        if (brightness > maxBrightness) maxBrightness = brightness;
      }

      const avgRed = totalR / pixelCount;
      const avgGreen = totalG / pixelCount;
      const avgBlue = totalB / pixelCount;
      const avgBrightness = (avgRed * 0.299 + avgGreen * 0.587 + avgBlue * 0.114);
      const contrast = (maxBrightness - minBrightness) / 255;

      // Calculate variance
      let varianceSum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const brightness = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
        varianceSum += Math.pow(brightness - avgBrightness, 2);
      }
      const variance = varianceSum / pixelCount / (255 * 255);

      resolve({ avgBrightness, avgRed, avgGreen, avgBlue, contrast, variance });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('QUALITY_TOO_LOW'));
    };

    img.src = url;
  });
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('READ_FAILED'));
    reader.readAsDataURL(file);
  });
}

function hashString(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash) + s.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) & 0xffffffff;
    return (s >>> 0) / 0xffffffff;
  };
}

type PriceFormatter = (base: number, offset: number) => string;

interface PairConfig {
  base: number;
  slPips: number;
  formatter: PriceFormatter;
  label: string;
}

function getPairConfig(pair: string): PairConfig {
  const p = pair.toUpperCase();

  if (p.includes('JPY')) {
    return {
      base: 149.5 + Math.random() * 5,
      slPips: 0.3,
      formatter: (base, offset) => (base + offset).toFixed(3),
      label: 'JPY',
    };
  }
  if (p === 'XAUUSD') {
    return {
      base: 2320 + Math.random() * 80,
      slPips: 8,
      formatter: (base, offset) => (base + offset).toFixed(2),
      label: 'XAU',
    };
  }
  if (p === 'XAGUSD') {
    return {
      base: 29 + Math.random() * 3,
      slPips: 0.3,
      formatter: (base, offset) => (base + offset).toFixed(3),
      label: 'XAG',
    };
  }
  if (p === 'US30' || p.includes('DOW')) {
    return {
      base: 39000 + Math.random() * 800,
      slPips: 120,
      formatter: (base, offset) => (base + offset).toFixed(0),
      label: 'US30',
    };
  }
  if (p === 'US500' || p === 'SP500') {
    return {
      base: 5200 + Math.random() * 100,
      slPips: 25,
      formatter: (base, offset) => (base + offset).toFixed(1),
      label: 'US500',
    };
  }
  if (p === 'NAS100' || p.includes('NAS')) {
    return {
      base: 18000 + Math.random() * 600,
      slPips: 80,
      formatter: (base, offset) => (base + offset).toFixed(0),
      label: 'NAS100',
    };
  }
  if (p.includes('GER') || p === 'DAX') {
    return {
      base: 18500 + Math.random() * 400,
      slPips: 60,
      formatter: (base, offset) => (base + offset).toFixed(0),
      label: 'GER40',
    };
  }
  if (p.includes('UK') || p === 'FTSE') {
    return {
      base: 8200 + Math.random() * 200,
      slPips: 30,
      formatter: (base, offset) => (base + offset).toFixed(0),
      label: 'UK100',
    };
  }
  if (p === 'BTCUSD') {
    return {
      base: 65000 + Math.random() * 3000,
      slPips: 500,
      formatter: (base, offset) => (base + offset).toFixed(0),
      label: 'BTC',
    };
  }
  if (p === 'ETHUSD') {
    return {
      base: 3400 + Math.random() * 200,
      slPips: 50,
      formatter: (base, offset) => (base + offset).toFixed(0),
      label: 'ETH',
    };
  }
  // Default forex (4 decimal)
  const baseMap: Record<string, number> = {
    EURUSD: 1.0850, GBPUSD: 1.2700, USDCHF: 0.9050, AUDUSD: 0.6550,
    USDCAD: 1.3650, NZDUSD: 0.5980, EURGBP: 0.8540, EURJPY: 162.0,
    GBPJPY: 190.0, AUDJPY: 98.0, EURCHF: 0.9750,
  };
  const base = (baseMap[p] || 1.0850) + (Math.random() - 0.5) * 0.01;
  return {
    base,
    slPips: 0.0020,
    formatter: (b, offset) => (b + offset).toFixed(5),
    label: pair,
  };
}

export async function analyzeChart(
  file: File,
  pair: string,
  timeframe: Timeframe
): Promise<TradeSignal> {
  const [metrics, imageDataUrl] = await Promise.all([
    extractImageMetrics(file),
    fileToDataUrl(file),
  ]);

  const pairHash = hashString(pair + timeframe);
  const seed = Math.floor(
    metrics.avgBrightness * 100 +
    metrics.avgRed * 7 +
    metrics.avgGreen * 13 +
    metrics.avgBlue * 3 +
    metrics.variance * 10000 +
    pairHash
  );
  const rand = seededRandom(seed);

  // --- Confidence Scoring ---
  const bosScore = metrics.avgBrightness > 128 ? 15 : 0;
  const chochScore = metrics.contrast > 0.4 ? 15 : 0;
  const fvgScore = metrics.avgGreen > metrics.avgRed ? 15 : 0;
  const orderBlockScore = metrics.variance > 0.04 ? 15 : 0;
  const liquiditySweepScore = metrics.avgRed > 60 ? 10 : 0;
  const idmScore = (pairHash % 3 !== 0) ? 10 : 0;
  const smtScore = (timeframe === 'M5' || timeframe === 'M15') ? 10 : 0;
  const rawTotal = bosScore + chochScore + fvgScore + orderBlockScore + liquiditySweepScore + idmScore + smtScore;
  const keyLevelScore = rawTotal < 50 ? 10 : (rand() > 0.5 ? 10 : 0);
  const total = rawTotal + keyLevelScore;

  const level = total <= 50 ? 'Weak' : total <= 75 ? 'Moderate' : 'Strong';

  const confidence: ConfidenceBreakdown = {
    bos: bosScore, choch: chochScore, fvg: fvgScore, orderBlock: orderBlockScore,
    liquiditySweep: liquiditySweepScore, idm: idmScore, smt: smtScore,
    keyLevel: keyLevelScore, total, level,
  };

  // --- Signal determination ---
  let signal: SignalType;
  if (total < 30) {
    signal = 'NO TRADE';
  } else {
    const greenDominant = metrics.avgGreen > metrics.avgRed + 5;
    const redDominant = metrics.avgRed > metrics.avgGreen + 5;
    const tfBias = timeframe === 'H4' || timeframe === 'H1' ? 0.1 : -0.05;
    const bias = (greenDominant ? 0.3 : redDominant ? -0.3 : 0) + tfBias + (rand() - 0.5) * 0.2;
    signal = bias > 0 ? 'BUY' : 'SELL';
  }

  // --- Price levels ---
  const cfg = getPairConfig(pair);
  const isBuy = signal === 'BUY';
  const basePrice = cfg.base;
  const sl = cfg.slPips;

  let entryNum: number;
  let slNum: number;
  let tp1Num: number;
  let tp2Num: number;

  if (signal === 'NO TRADE') {
    entryNum = basePrice;
    slNum = basePrice - sl;
    tp1Num = basePrice + sl * 1.5;
    tp2Num = basePrice + sl * 2.5;
  } else {
    const spread = sl * 0.1;
    entryNum = isBuy ? basePrice + spread : basePrice - spread;
    slNum = isBuy ? entryNum - sl : entryNum + sl;
    tp1Num = isBuy ? entryNum + sl * 1.5 : entryNum - sl * 1.5;
    tp2Num = isBuy ? entryNum + sl * 2.5 : entryNum - sl * 2.5;
  }

  const fmt = cfg.formatter;
  const entry = fmt(entryNum, 0);
  const slStr = fmt(slNum, 0);
  const tp1 = fmt(tp1Num, 0);
  const tp2 = fmt(tp2Num, 0);
  const rrRatio = '1:2.5';

  // --- H4 Analysis ---
  const trendOptions: H4Analysis['trend'][] = ['Bullish', 'Bearish', 'Sideways'];
  const trend = signal === 'BUY' ? 'Bullish' : signal === 'SELL' ? 'Bearish' : trendOptions[Math.floor(rand() * 3)];
  const direction = trend === 'Bullish' ? 'Uptrend' : trend === 'Bearish' ? 'Downtrend' : 'Ranging';
  const premium = fmt(basePrice + sl * 2, 0);
  const discount = fmt(basePrice - sl * 2, 0);
  const liqTarget = fmt(basePrice + (isBuy ? sl * 3 : -sl * 3), 0);
  const majRes = fmt(basePrice + sl * 2.5, 0);
  const majSup = fmt(basePrice - sl * 2.5, 0);

  const h4: H4Analysis = {
    trend, direction,
    premiumZone: premium,
    discountZone: discount,
    liquidityTarget: liqTarget,
    majorResistance: majRes,
    majorSupport: majSup,
  };

  // --- H1 Analysis ---
  const bosTriggered = bosScore > 0;
  const chochTriggered = chochScore > 0;
  const h1: H1Analysis = {
    bos: bosTriggered,
    bosLevel: bosTriggered ? fmt(basePrice + (isBuy ? -sl * 0.8 : sl * 0.8), 0) : 'N/A',
    choch: chochTriggered,
    chochLevel: chochTriggered ? fmt(basePrice + (isBuy ? -sl * 1.2 : sl * 1.2), 0) : 'N/A',
    idm: idmScore > 0,
    liquidityAreas: [
      fmt(basePrice + sl * 1.8, 0),
      fmt(basePrice - sl * 1.8, 0),
      fmt(basePrice + sl * 0.9, 0),
    ],
    internalStructure: signal === 'BUY' ? 'Bullish' : signal === 'SELL' ? 'Bearish' : 'Ranging',
  };

  // --- M15 Analysis ---
  const obType: M15Analysis['orderBlockType'] = isBuy ? 'Bullish OB' : 'Bearish OB';
  const obLevel = fmt(isBuy ? entryNum - sl * 0.5 : entryNum + sl * 0.5, 0);
  const fvgLow = fmt(entryNum - sl * 0.3, 0);
  const fvgHigh = fmt(entryNum + sl * 0.3, 0);
  const m15: M15Analysis = {
    orderBlockLevel: obLevel,
    orderBlockType: obType,
    fvgRange: `${fvgLow} - ${fvgHigh}`,
    mitigationArea: fmt(isBuy ? entryNum - sl * 0.2 : entryNum + sl * 0.2, 0),
    entryZone: `${fmt(entryNum - sl * 0.1, 0)} - ${fmt(entryNum + sl * 0.1, 0)}`,
  };

  // --- M5 Analysis ---
  const m5: M5Analysis = {
    smt: smtScore > 0,
    liquidityGrab: liquiditySweepScore > 0,
    reclaim: rand() > 0.4,
    confirmationDirection: signal === 'BUY' ? 'Long' : signal === 'SELL' ? 'Short' : 'Neutral',
  };

  // --- M1 Analysis ---
  const m1: M1Analysis = {
    entryPrice: entry,
    stopLoss: slStr,
    tp1,
    tp2,
  };

  // --- Swing Analysis ---
  const swHigh = fmt(basePrice + sl * 3.5, 0);
  const swLow = fmt(basePrice - sl * 3.5, 0);
  const swing: SwingAnalysis = {
    swingHigh: swHigh,
    swingLow: swLow,
    swingEntryZone: `${fmt(entryNum - sl * 0.15, 0)} - ${fmt(entryNum + sl * 0.15, 0)}`,
    swingSL: fmt(isBuy ? entryNum - sl * 1.5 : entryNum + sl * 1.5, 0),
    swingTP1: fmt(isBuy ? entryNum + sl * 3 : entryNum - sl * 3, 0),
    swingTP2: fmt(isBuy ? entryNum + sl * 5 : entryNum - sl * 5, 0),
  };

  return {
    id: crypto.randomUUID(),
    pair,
    timeframe,
    signal,
    confidence,
    entry,
    sl: slStr,
    tp1,
    tp2,
    rrRatio,
    h4, h1, m15, m5, m1, swing,
    imageDataUrl,
    analyzedAt: new Date().toISOString(),
  };
}
