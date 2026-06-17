import { useState, useCallback } from 'react';
import { ChartUploader } from '@/components/upload/ChartUploader';
import { SignalCard } from '@/components/analysis/SignalCard';
import { ConfidenceBreakdownPanel } from '@/components/analysis/ConfidenceBreakdown';
import { TimeframeAnalysis } from '@/components/analysis/TimeframeAnalysis';
import { SwingCard } from '@/components/analysis/SwingCard';
import { analyzeChart } from '@/lib/analysisEngine';
import { useAnalyses } from '@/hooks/useAnalyses';
import type { TradeSignal, Timeframe } from '@/lib/types';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { ScanLine, Save, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Progress } from '@/components/ui/progress';

const PAIRS: Record<string, string[]> = {
  'Forex Majors': ['EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'AUDUSD', 'USDCAD', 'NZDUSD'],
  'Forex Minors': ['EURGBP', 'EURJPY', 'GBPJPY', 'AUDJPY', 'EURCHF'],
  'Metals': ['XAUUSD', 'XAGUSD'],
  'Indices': ['US30', 'US500', 'NAS100', 'GER40', 'UK100'],
  'Crypto': ['BTCUSD', 'ETHUSD'],
};

const TIMEFRAMES: Timeframe[] = ['H4', 'H1', 'M15', 'M5', 'M1'];

const TF_LABELS: Record<Timeframe, string> = {
  H4: 'Macro Bias',
  H1: 'Structure',
  M15: 'Setup',
  M5: 'Confirmation',
  M1: 'Entry',
};

export default function Analyzer() {
  const [file, setFile] = useState<File | null>(null);
  const [pair, setPair] = useState<string>('');
  const [timeframe, setTimeframe] = useState<Timeframe | ''>('');
  const [result, setResult] = useState<TradeSignal | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const { addAnalysis } = useAnalyses();
  const { toast } = useToast();

  const canAnalyze = !!file && !!pair && !!timeframe && !analyzing;

  const handleFile = useCallback((f: File) => {
    setFile(f);
    setResult(null);
    setSaved(false);
    setError('');
  }, []);

  const handleClear = useCallback(() => {
    setFile(null);
    setResult(null);
    setSaved(false);
    setError('');
    setProgress(0);
  }, []);

  const handleAnalyze = async () => {
    if (!file || !pair || !timeframe) return;
    setAnalyzing(true);
    setResult(null);
    setSaved(false);
    setError('');
    setProgress(0);

    const interval = setInterval(() => {
      setProgress(p => Math.min(p + Math.random() * 18 + 5, 90));
    }, 150);

    try {
      const signal = await analyzeChart(file, pair, timeframe as Timeframe);
      clearInterval(interval);
      setProgress(100);
      await new Promise(r => setTimeout(r, 300));
      setResult(signal);
    } catch (err: unknown) {
      clearInterval(interval);
      setProgress(0);
      const msg = err instanceof Error ? err.message : 'UNKNOWN';
      if (msg === 'QUALITY_TOO_LOW' || msg === 'CANVAS_FAILED') {
        setError('Chart quality too low. Please upload a clearer screenshot.');
      } else {
        setError('Analysis failed. Please try again.');
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = () => {
    if (!result) return;
    addAnalysis(result);
    setSaved(true);
    toast({ title: 'Analysis saved', description: `${result.pair} ${result.timeframe} analysis saved to history.` });
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Chart Analyzer</h1>
        <p className="text-sm text-muted-foreground mt-1">Upload a chart screenshot and get Smart Money Concept analysis</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              1. Chart Screenshot
            </label>
            <ChartUploader file={file} onFile={handleFile} onClear={handleClear} error={error} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              2. Trading Pair
            </label>
            <Select value={pair} onValueChange={setPair}>
              <SelectTrigger data-testid="pair-select" className="w-full font-mono">
                <SelectValue placeholder="Select pair..." />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PAIRS).map(([group, pairs]) => (
                  <SelectGroup key={group}>
                    <SelectLabel className="text-xs text-muted-foreground">{group}</SelectLabel>
                    {pairs.map(p => (
                      <SelectItem key={p} value={p} className="font-mono">
                        {p}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              3. Timeframe
            </label>
            <div className="grid grid-cols-5 gap-1.5" data-testid="timeframe-selector">
              {TIMEFRAMES.map(tf => (
                <button
                  key={tf}
                  onClick={() => setTimeframe(tf)}
                  data-testid={`tf-${tf}`}
                  className={cn(
                    'flex flex-col items-center py-2 px-1 rounded-lg border text-xs font-mono font-semibold transition-all duration-150',
                    timeframe === tf
                      ? 'bg-primary/10 border-primary/40 text-primary'
                      : 'border-border text-muted-foreground hover:border-primary/30 hover:text-foreground hover:bg-muted/40'
                  )}
                >
                  <span>{tf}</span>
                  <span className="text-[9px] font-normal opacity-70 mt-0.5 text-center leading-tight">{TF_LABELS[tf]}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={handleAnalyze}
            disabled={!canAnalyze}
            data-testid="analyze-button"
            className={cn(
              'w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all duration-200',
              canAnalyze
                ? 'bg-primary text-primary-foreground hover:opacity-90 shadow-lg shadow-primary/20 cursor-pointer'
                : 'bg-muted text-muted-foreground cursor-not-allowed opacity-50'
            )}
          >
            <ScanLine className="w-4 h-4" />
            {analyzing ? 'Analyzing...' : 'Analyze Chart'}
          </button>

          <AnimatePresence>
            {analyzing && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Analyzing chart patterns...</span>
                    <span className="font-mono">{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} className="h-1.5" />
                  <div className="text-xs text-muted-foreground/70 text-center font-mono">
                    {progress < 30 ? 'Reading image data...' : progress < 60 ? 'Detecting structures...' : progress < 85 ? 'Calculating confidence...' : 'Generating setup...'}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
            <span>Analysis Flow</span>
          </div>
          <div className="space-y-2">
            {[
              { label: 'Upload Screenshot', done: !!file },
              { label: 'Select Pair', done: !!pair },
              { label: 'Select Timeframe', done: !!timeframe },
              { label: 'Analyze', done: !!result },
              { label: 'Generate Trading Setup', done: !!result },
            ].map((step, i) => (
              <div key={i} className="flex items-center gap-3">
                <div className={cn(
                  'flex items-center justify-center w-6 h-6 rounded-full border text-xs font-mono font-bold flex-shrink-0',
                  step.done ? 'bg-primary border-primary text-primary-foreground' : 'border-border text-muted-foreground'
                )}>
                  {step.done ? <CheckCircle className="w-3.5 h-3.5" /> : i + 1}
                </div>
                <span className={cn('text-sm', step.done ? 'text-foreground' : 'text-muted-foreground')}>{step.label}</span>
              </div>
            ))}
          </div>
          {pair && (
            <div className="mt-4 pt-4 border-t border-border">
              <div className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Selected</div>
              <div className="font-mono text-sm text-foreground font-semibold">{pair} {timeframe}</div>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: 'spring', damping: 20, stiffness: 200 }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-foreground">Analysis Results</h2>
              <button
                onClick={handleSave}
                disabled={saved}
                data-testid="save-analysis-button"
                className={cn(
                  'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-150',
                  saved
                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 cursor-default'
                    : 'bg-primary text-primary-foreground hover:opacity-90 cursor-pointer'
                )}
              >
                {saved ? <><CheckCircle className="w-4 h-4" /> Saved</> : <><Save className="w-4 h-4" /> Save Analysis</>}
              </button>
            </div>

            <SignalCard signal={result} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ConfidenceBreakdownPanel breakdown={result.confidence} />
              <SwingCard signal={result} />
            </div>
            <TimeframeAnalysis signal={result} />

            {result.imageDataUrl && (
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Chart Preview</div>
                <img
                  src={result.imageDataUrl}
                  alt="Analyzed chart"
                  className="w-full max-h-64 object-contain rounded-lg bg-black/30"
                  data-testid="result-chart-preview"
                />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Toaster />
    </div>
  );
}
