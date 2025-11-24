"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from "recharts";
import {
  monteCarloSimulation,
  blackScholesCall,
  blackScholesPut,
  type OptionParams,
} from "@/utils/monteCarlo";
import { Moon, Sun, Play, Pause, Zap } from "lucide-react";

export default function Home() {
  // Input parameters
  const [S0, setS0] = useState(100);
  const [K, setK] = useState(100);
  const [T, setT] = useState(1);
  const [r, setR] = useState(5);
  const [q, setQ] = useState(0);
  const [sigma, setSigma] = useState(20);
  const [numSims, setNumSims] = useState(10000);
  const [numSteps, setNumSteps] = useState(252);
  const [optionType, setOptionType] = useState<"call" | "put">("call");
  const [darkMode, setDarkMode] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);

  // Results
  const [result, setResult] = useState<any>(null);

  // Toggle dark mode
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  // Convert percentage inputs to decimals
  const params: OptionParams = useMemo(
    () => ({
      S0,
      K,
      T,
      r: r / 100,
      q: q / 100,
      sigma: sigma / 100,
      numSims,
      numSteps,
    }),
    [S0, K, T, r, q, sigma, numSims, numSteps]
  );

  // Calculate Black-Scholes prices
  const bsCall = useMemo(() => blackScholesCall(params), [params]);
  const bsPut = useMemo(() => blackScholesPut(params), [params]);

  // Run simulation
  const runSimulation = useCallback(() => {
    setIsCalculating(true);
    // Use setTimeout to allow UI to update
    setTimeout(() => {
      try {
        const simResult = monteCarloSimulation(params);
        setResult(simResult);
      } catch (error) {
        console.error("Simulation error:", error);
      } finally {
        setIsCalculating(false);
      }
    }, 10);
  }, [params]);

  // Auto-run on parameter change
  useEffect(() => {
    if (!isRunning) return;
    runSimulation();
  }, [params, isRunning, runSimulation]);

  // Initial run
  useEffect(() => {
    runSimulation();
  }, []);

  // Prepare chart data
  const pathChartData = useMemo(() => {
    if (!result?.paths) return [];
    const maxLength = Math.max(...result.paths.map((p) => p.length));
    return Array.from({ length: maxLength }, (_, i) => {
      const dataPoint: any = { time: (i / numSteps) * T };
      result.paths.forEach((path, idx) => {
        dataPoint[`path${idx}`] = path[i] ?? path[path.length - 1];
      });
      return dataPoint;
    });
  }, [result, numSteps, T]);

  const terminalPriceData = useMemo(() => {
    if (!result?.terminalPrices) return [];
    const bins = 50;
    const min = Math.min(...result.terminalPrices);
    const max = Math.max(...result.terminalPrices);
    const binWidth = (max - min) / bins;
    const histogram = Array(bins).fill(0).map((_, i) => ({
      price: min + (i + 0.5) * binWidth,
      count: 0,
      inTheMoney: false,
    }));

    result.terminalPrices.forEach((price) => {
      const binIndex = Math.min(
        Math.floor((price - min) / binWidth),
        bins - 1
      );
      if (binIndex >= 0 && binIndex < bins) {
        histogram[binIndex].count++;
        if (optionType === "call" ? price > K : price < K) {
          histogram[binIndex].inTheMoney = true;
        }
      }
    });

    return histogram;
  }, [result, K, optionType]);

  const payoffData = useMemo(() => {
    if (!result) return [];
    const payoffs = optionType === "call" ? result.callPayoffs : result.putPayoffs;
    if (payoffs.length === 0) return [];

    const bins = 50;
    const min = 0;
    const max = Math.max(...payoffs);
    const binWidth = max / bins;
    const histogram = Array(bins).fill(0).map((_, i) => ({
      payoff: (i + 0.5) * binWidth,
      count: 0,
    }));

    payoffs.forEach((payoff) => {
      const binIndex = Math.min(Math.floor(payoff / binWidth), bins - 1);
      if (binIndex >= 0 && binIndex < bins) {
        histogram[binIndex].count++;
      }
    });

    return histogram;
  }, [result, optionType]);

  const convergenceData = useMemo(() => {
    if (!result?.convergenceData) return [];
    return result.convergenceData.numSims.map((n, i) => ({
      simulations: n,
      call: result.convergenceData.callPrices[i],
      put: result.convergenceData.putPrices[i],
      bsCall,
      bsPut,
    }));
  }, [result, bsCall, bsPut]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                Monte Carlo Option Pricing Simulator
              </h1>
              <p className="text-muted-foreground mt-2">
                Visualize 10,000 Paths – Interactive European Options Pricing
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Label htmlFor="dark-mode">Dark Mode</Label>
                <Switch
                  id="dark-mode"
                  checked={darkMode}
                  onCheckedChange={setDarkMode}
                />
              </div>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setDarkMode(!darkMode)}
              >
                {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Input Panel */}
          <div className="lg:col-span-1 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Option Parameters</CardTitle>
                <CardDescription>Adjust parameters to see real-time results</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Option Type Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/50">
                  <Label className="text-base font-semibold">Option Type</Label>
                  <div className="flex gap-2">
                    <Button
                      variant={optionType === "call" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setOptionType("call")}
                    >
                      Call
                    </Button>
                    <Button
                      variant={optionType === "put" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setOptionType("put")}
                    >
                      Put
                    </Button>
                  </div>
                </div>

                {/* Underlying Price */}
                <div className="space-y-2">
                  <Label htmlFor="S0">Underlying Price (S₀)</Label>
                  <Input
                    id="S0"
                    type="number"
                    value={S0}
                    onChange={(e) => setS0(Number(e.target.value))}
                  />
                </div>

                {/* Strike Price */}
                <div className="space-y-2">
                  <Label htmlFor="K">Strike Price (K)</Label>
                  <Input
                    id="K"
                    type="number"
                    value={K}
                    onChange={(e) => setK(Number(e.target.value))}
                  />
                </div>

                {/* Time to Expiration */}
                <div className="space-y-2">
                  <Label htmlFor="T">Time to Expiration (years)</Label>
                  <Input
                    id="T"
                    type="number"
                    step="0.1"
                    value={T}
                    onChange={(e) => setT(Number(e.target.value))}
                  />
                </div>

                {/* Risk-Free Rate */}
                <div className="space-y-2">
                  <Label htmlFor="r">Risk-Free Rate (%)</Label>
                  <Input
                    id="r"
                    type="number"
                    step="0.1"
                    value={r}
                    onChange={(e) => setR(Number(e.target.value))}
                  />
                </div>

                {/* Dividend Yield */}
                <div className="space-y-2">
                  <Label htmlFor="q">Dividend Yield (%)</Label>
                  <Input
                    id="q"
                    type="number"
                    step="0.1"
                    value={q}
                    onChange={(e) => setQ(Number(e.target.value))}
                  />
                </div>

                {/* Volatility */}
                <div className="space-y-2">
                  <Label htmlFor="sigma">Volatility (%)</Label>
                  <Input
                    id="sigma"
                    type="number"
                    step="0.1"
                    value={sigma}
                    onChange={(e) => setSigma(Number(e.target.value))}
                  />
                </div>

                {/* Number of Simulations */}
                <div className="space-y-4">
                  <div className="flex justify-between">
                    <Label htmlFor="sims">Number of Simulations</Label>
                    <span className="text-sm text-muted-foreground">{numSims.toLocaleString()}</span>
                  </div>
                  <Slider
                    id="sims"
                    min={100}
                    max={50000}
                    step={100}
                    value={[numSims]}
                    onValueChange={([value]) => setNumSims(value)}
                  />
                </div>

                {/* Number of Time Steps */}
                <div className="space-y-2">
                  <Label htmlFor="steps">Number of Time Steps</Label>
                  <Input
                    id="steps"
                    type="number"
                    value={numSteps}
                    onChange={(e) => setNumSteps(Number(e.target.value))}
                  />
                </div>

                {/* Control Buttons */}
                <div className="flex gap-2 pt-4">
                  <Button
                    className="flex-1"
                    onClick={runSimulation}
                    disabled={isCalculating}
                  >
                    {isCalculating ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Calculating...
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 mr-2" />
                        Run Simulation
                      </>
                    )}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setIsRunning(!isRunning)}
                  >
                    {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  </Button>
                </div>

                <Button
                  className="w-full"
                  variant="secondary"
                  onClick={() => {
                    setNumSims(50000);
                    runSimulation();
                  }}
                  disabled={isCalculating}
                >
                  <Zap className="h-4 w-4 mr-2" />
                  Run 50,000 Paths
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Results and Charts */}
          <div className="lg:col-span-2 space-y-6">
            {/* Results Display */}
            {result && (
              <Card>
                <CardHeader>
                  <CardTitle>Pricing Results</CardTitle>
                  <CardDescription>Monte Carlo vs Black-Scholes Comparison</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Call Option Results */}
                    <div className="space-y-2 p-4 rounded-lg border bg-muted/30">
                      <h3 className="font-semibold text-lg">Call Option</h3>
                      <div className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Monte Carlo:</span>
                          <span className="font-mono font-semibold">
                            ${result.callPrice.toFixed(4)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Std Error:</span>
                          <span className="font-mono">±${result.callStdError.toFixed(4)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">95% CI:</span>
                          <span className="font-mono text-xs">
                            [${result.callCI[0].toFixed(4)}, ${result.callCI[1].toFixed(4)}]
                          </span>
                        </div>
                        <div className="flex justify-between pt-2 border-t">
                          <span className="text-muted-foreground">Black-Scholes:</span>
                          <span className="font-mono font-semibold">${bsCall.toFixed(4)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Difference:</span>
                          <span
                            className={`font-mono ${
                              Math.abs(result.callPrice - bsCall) < 0.1
                                ? "text-green-600"
                                : "text-orange-600"
                            }`}
                          >
                            ${(result.callPrice - bsCall).toFixed(4)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Put Option Results */}
                    <div className="space-y-2 p-4 rounded-lg border bg-muted/30">
                      <h3 className="font-semibold text-lg">Put Option</h3>
                      <div className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Monte Carlo:</span>
                          <span className="font-mono font-semibold">
                            ${result.putPrice.toFixed(4)}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Std Error:</span>
                          <span className="font-mono">±${result.putStdError.toFixed(4)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">95% CI:</span>
                          <span className="font-mono text-xs">
                            [${result.putCI[0].toFixed(4)}, ${result.putCI[1].toFixed(4)}]
                          </span>
                        </div>
                        <div className="flex justify-between pt-2 border-t">
                          <span className="text-muted-foreground">Black-Scholes:</span>
                          <span className="font-mono font-semibold">${bsPut.toFixed(4)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Difference:</span>
                          <span
                            className={`font-mono ${
                              Math.abs(result.putPrice - bsPut) < 0.1
                                ? "text-green-600"
                                : "text-orange-600"
                            }`}
                          >
                            ${(result.putPrice - bsPut).toFixed(4)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Chart 1: Sample Price Paths */}
            <Card>
              <CardHeader>
                <CardTitle>Sample Price Paths</CardTitle>
                <CardDescription>
                  {result?.paths.length || 0} randomly selected simulated paths
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={pathChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="time"
                      label={{ value: "Time (years)", position: "insideBottom", offset: -5 }}
                    />
                    <YAxis
                      label={{ value: "Stock Price ($)", angle: -90, position: "insideLeft" }}
                    />
                    <Tooltip />
                    <ReferenceLine y={K} stroke="#ef4444" strokeDasharray="3 3" label="Strike" />
                    {result?.paths.slice(0, 20).map((_, idx) => (
                      <Line
                        key={idx}
                        type="monotone"
                        dataKey={`path${idx}`}
                        stroke={`hsl(${(idx * 137.5) % 360}, 70%, 50%)`}
                        strokeWidth={1}
                        dot={false}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Chart 2: Terminal Price Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>Terminal Stock Price Distribution</CardTitle>
                <CardDescription>
                  Histogram of final stock prices with {optionType === "call" ? "call" : "put"}{" "}
                  payoff region highlighted
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={terminalPriceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="price"
                      label={{ value: "Terminal Stock Price ($)", position: "insideBottom", offset: -5 }}
                    />
                    <YAxis label={{ value: "Frequency", angle: -90, position: "insideLeft" }} />
                    <Tooltip />
                    <ReferenceLine x={K} stroke="#ef4444" strokeDasharray="3 3" label="Strike" />
                    <Bar dataKey="count" fillOpacity={0.7}>
                      {terminalPriceData.map((entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={entry.inTheMoney ? "#10b981" : "#3b82f6"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Chart 3: Convergence */}
            <Card>
              <CardHeader>
                <CardTitle>Convergence Analysis</CardTitle>
                <CardDescription>
                  How option price stabilizes as number of simulations increases
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={convergenceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="simulations"
                      label={{ value: "Number of Simulations", position: "insideBottom", offset: -5 }}
                    />
                    <YAxis
                      label={{ value: "Option Price ($)", angle: -90, position: "insideLeft" }}
                    />
                    <Tooltip />
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="call"
                      stroke="#3b82f6"
                      name="MC Call"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="put"
                      stroke="#8b5cf6"
                      name="MC Put"
                      strokeWidth={2}
                    />
                    <Line
                      type="monotone"
                      dataKey="bsCall"
                      stroke="#ef4444"
                      strokeDasharray="5 5"
                      name="BS Call"
                    />
                    <Line
                      type="monotone"
                      dataKey="bsPut"
                      stroke="#f59e0b"
                      strokeDasharray="5 5"
                      name="BS Put"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Chart 4: Payoff Distribution */}
            <Card>
              <CardHeader>
                <CardTitle>
                  {optionType === "call" ? "Call" : "Put"} Payoff Distribution
                </CardTitle>
                <CardDescription>
                  Histogram of discounted payoffs from all simulations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={payoffData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      dataKey="payoff"
                      label={{ value: "Discounted Payoff ($)", position: "insideBottom", offset: -5 }}
                    />
                    <YAxis label={{ value: "Frequency", angle: -90, position: "insideLeft" }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#10b981" fillOpacity={0.7} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Educational Section */}
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Understanding Monte Carlo Option Pricing</CardTitle>
            <CardDescription>
              A step-by-step guide to how this simulation works
            </CardDescription>
          </CardHeader>
          <CardContent className="prose prose-slate dark:prose-invert max-w-none space-y-6">
            <section>
              <h3 className="text-2xl font-semibold mb-3">1. The Monte Carlo Method</h3>
              <p className="text-muted-foreground">
                Monte Carlo simulation is a powerful numerical method for pricing options when
                analytical solutions (like Black-Scholes) are difficult or impossible to derive.
                The idea is simple: simulate thousands of possible future stock price paths, calculate
                the option payoff for each path, and average the discounted payoffs to get the option price.
              </p>
            </section>

            <section>
              <h3 className="text-2xl font-semibold mb-3">2. Geometric Brownian Motion (GBM)</h3>
              <p className="text-muted-foreground mb-2">
                We model stock prices using GBM, which assumes the stock price follows:
              </p>
              <div className="bg-muted p-4 rounded-lg font-mono text-sm my-4">
                Sₜ = S₀ × exp[(r - q - σ²/2)×Δt + σ×√Δt×Z]
              </div>
              <p className="text-muted-foreground">
                where:
              </p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-4">
                <li><strong>S₀</strong> = initial stock price</li>
                <li><strong>r</strong> = risk-free interest rate</li>
                <li><strong>q</strong> = dividend yield</li>
                <li><strong>σ</strong> = volatility (standard deviation of returns)</li>
                <li><strong>Δt</strong> = time step</li>
                <li><strong>Z</strong> = random number from standard normal distribution N(0,1)</li>
              </ul>
            </section>

            <section>
              <h3 className="text-2xl font-semibold mb-3">3. Risk-Neutral Valuation</h3>
              <p className="text-muted-foreground">
                The key insight of risk-neutral pricing is that we can value options as if investors
                are risk-neutral. This means we use the risk-free rate <strong>r</strong> as the
                expected return, not the actual expected return of the stock. The drift term{" "}
                <strong>(r - q - σ²/2)</strong> ensures we're pricing in the risk-neutral measure,
                which eliminates the need to estimate the stock's expected return.
              </p>
            </section>

            <section>
              <h3 className="text-2xl font-semibold mb-3">4. The Simulation Process</h3>
              <p className="text-muted-foreground mb-2">For each simulation:</p>
              <ol className="list-decimal list-inside space-y-2 text-muted-foreground ml-4">
                <li>Generate a full price path by repeatedly applying the GBM formula</li>
                <li>Calculate the terminal stock price S_T at expiration</li>
                <li>Compute the payoff:
                  <ul className="list-disc list-inside ml-6 mt-1">
                    <li>Call: max(S_T - K, 0)</li>
                    <li>Put: max(K - S_T, 0)</li>
                  </ul>
                </li>
                <li>Discount the payoff to present value: e^(-rT) × payoff</li>
              </ol>
              <p className="text-muted-foreground mt-4">
                The option price is simply the average of all discounted payoffs:
              </p>
              <div className="bg-muted p-4 rounded-lg font-mono text-sm my-4">
                Option Price = (1/N) × Σ e^(-rT) × Payoff_i
              </div>
            </section>

            <section>
              <h3 className="text-2xl font-semibold mb-3">5. Understanding the Charts</h3>
              <div className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Sample Price Paths</h4>
                  <p className="text-muted-foreground">
                    Shows 50-100 randomly selected simulated paths. Each path represents one possible
                    future evolution of the stock price. The red dashed line indicates the strike price.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Terminal Price Distribution</h4>
                  <p className="text-muted-foreground">
                    A histogram showing where stock prices end up at expiration. The green region
                    highlights prices that result in positive payoffs (in-the-money scenarios).
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Convergence Graph</h4>
                  <p className="text-muted-foreground">
                    Demonstrates how the Monte Carlo estimate stabilizes as we increase the number
                    of simulations. The dashed lines show the exact Black-Scholes prices for comparison.
                    Notice how the estimate converges to the theoretical value!
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold mb-2">Payoff Distribution</h4>
                  <p className="text-muted-foreground">
                    Shows the distribution of discounted payoffs. Most payoffs are zero (out-of-the-money),
                    but when the option is in-the-money, payoffs can be substantial.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h3 className="text-2xl font-semibold mb-3">6. Standard Error and Confidence Intervals</h3>
              <p className="text-muted-foreground">
                The standard error measures the uncertainty in our Monte Carlo estimate. It decreases
                as 1/√N, where N is the number of simulations. The 95% confidence interval tells us
                that the true option price lies within this range with 95% probability. As you increase
                the number of simulations, the confidence interval narrows, and the estimate becomes
                more precise.
              </p>
            </section>

            <section>
              <h3 className="text-2xl font-semibold mb-3">7. Why Monte Carlo?</h3>
              <p className="text-muted-foreground">
                While Black-Scholes provides an exact analytical solution for European options,
                Monte Carlo is essential for:
              </p>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground ml-4">
                <li>American options (early exercise)</li>
                <li>Exotic options with complex payoffs</li>
                <li>Multi-asset options</li>
                <li>Options with path-dependent features</li>
                <li>Understanding the distribution of outcomes</li>
              </ul>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

