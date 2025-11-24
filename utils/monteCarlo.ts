/**
 * Monte Carlo Option Pricing Utilities
 * 
 * This module implements Geometric Brownian Motion (GBM) simulation
 * for pricing European Call and Put options using the risk-neutral measure.
 */

export interface OptionParams {
  S0: number;        // Underlying price
  K: number;         // Strike price
  T: number;         // Time to expiration (years)
  r: number;         // Risk-free rate (as decimal, e.g., 0.05 for 5%)
  q: number;         // Dividend yield (as decimal)
  sigma: number;     // Volatility (as decimal, e.g., 0.20 for 20%)
  numSims: number;   // Number of simulations
  numSteps: number;  // Number of time steps
}

export interface SimulationResult {
  callPrice: number;
  putPrice: number;
  callStdError: number;
  putStdError: number;
  callCI: [number, number];  // 95% confidence interval
  putCI: [number, number];
  paths: number[][];         // Sample paths (50-100 paths)
  terminalPrices: number[];   // All terminal stock prices
  callPayoffs: number[];      // All call payoffs
  putPayoffs: number[];       // All put payoffs
  convergenceData: {          // For convergence chart
    numSims: number[];
    callPrices: number[];
    putPrices: number[];
  };
}

/**
 * Generate a random number from standard normal distribution using Box-Muller transform
 */
function randomNormal(): number {
  const u1 = Math.random();
  const u2 = Math.random();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * Black-Scholes formula for European Call option
 * 
 * C = S₀e^(-qT)N(d₁) - Ke^(-rT)N(d₂)
 * where:
 * d₁ = [ln(S₀/K) + (r - q + σ²/2)T] / (σ√T)
 * d₂ = d₁ - σ√T
 */
export function blackScholesCall(params: OptionParams): number {
  const { S0, K, T, r, q, sigma } = params;
  
  if (T <= 0) {
    return Math.max(S0 - K, 0);
  }
  
  const d1 = (Math.log(S0 / K) + (r - q + (sigma * sigma) / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  
  // Cumulative distribution function of standard normal
  const N = (x: number): number => {
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;
    
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x) / Math.sqrt(2.0);
    
    const t = 1.0 / (1.0 + p * x);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    
    return 0.5 * (1.0 + sign * y);
  };
  
  const callPrice = S0 * Math.exp(-q * T) * N(d1) - K * Math.exp(-r * T) * N(d2);
  return Math.max(callPrice, 0);
}

/**
 * Black-Scholes formula for European Put option (using Put-Call Parity)
 * 
 * P = Ke^(-rT)N(-d₂) - S₀e^(-qT)N(-d₁)
 */
export function blackScholesPut(params: OptionParams): number {
  const { S0, K, T, r, q, sigma } = params;
  
  if (T <= 0) {
    return Math.max(K - S0, 0);
  }
  
  const d1 = (Math.log(S0 / K) + (r - q + (sigma * sigma) / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  
  const N = (x: number): number => {
    const a1 = 0.254829592;
    const a2 = -0.284496736;
    const a3 = 1.421413741;
    const a4 = -1.453152027;
    const a5 = 1.061405429;
    const p = 0.3275911;
    
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x) / Math.sqrt(2.0);
    
    const t = 1.0 / (1.0 + p * x);
    const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
    
    return 0.5 * (1.0 + sign * y);
  };
  
  const putPrice = K * Math.exp(-r * T) * N(-d2) - S0 * Math.exp(-q * T) * N(-d1);
  return Math.max(putPrice, 0);
}

/**
 * Simulate a single price path using Geometric Brownian Motion
 * 
 * Sₜ = S₀ × exp[(r - q - σ²/2)×Δt + σ×√Δt×Z]
 * where Z ~ N(0,1)
 * 
 * The drift term (r - q - σ²/2) ensures we're in the risk-neutral measure.
 */
function simulatePath(params: OptionParams): number[] {
  const { S0, T, r, q, sigma, numSteps } = params;
  const dt = T / numSteps;
  const drift = (r - q - (sigma * sigma) / 2) * dt;
  const diffusion = sigma * Math.sqrt(dt);
  
  const path = [S0];
  let currentPrice = S0;
  
  for (let i = 0; i < numSteps; i++) {
    const Z = randomNormal();
    currentPrice = currentPrice * Math.exp(drift + diffusion * Z);
    path.push(currentPrice);
  }
  
  return path;
}

/**
 * Main Monte Carlo simulation function
 * 
 * For each simulation:
 * 1. Generate a full price path using GBM
 * 2. Calculate terminal stock price S_T
 * 3. Calculate payoff: max(S_T - K, 0) for Call, max(K - S_T, 0) for Put
 * 4. Discount payoff to present value: e^(-rT) × payoff
 * 
 * Option price = average of all discounted payoffs
 */
export function monteCarloSimulation(params: OptionParams): SimulationResult {
  const { S0, K, T, r, numSims } = params;
  const discountFactor = Math.exp(-r * T);
  
  const callPayoffs: number[] = [];
  const putPayoffs: number[] = [];
  const terminalPrices: number[] = [];
  const allPaths: number[][] = [];
  const convergenceData = {
    numSims: [] as number[],
    callPrices: [] as number[],
    putPrices: [] as number[],
  };
  
  let callSum = 0;
  let putSum = 0;
  let callSumSq = 0;
  let putSumSq = 0;
  
  // Sample paths for visualization (50-100 paths, randomly selected)
  const numSamplePaths = Math.min(100, Math.max(50, Math.floor(numSims / 100)));
  const sampleIndices = new Set<number>();
  while (sampleIndices.size < numSamplePaths) {
    sampleIndices.add(Math.floor(Math.random() * numSims));
  }
  
  for (let i = 0; i < numSims; i++) {
    const path = simulatePath(params);
    const terminalPrice = path[path.length - 1];
    terminalPrices.push(terminalPrice);
    
    // Calculate payoffs
    const callPayoff = Math.max(terminalPrice - K, 0);
    const putPayoff = Math.max(K - terminalPrice, 0);
    
    const discountedCallPayoff = discountFactor * callPayoff;
    const discountedPutPayoff = discountFactor * putPayoff;
    
    callPayoffs.push(discountedCallPayoff);
    putPayoffs.push(discountedPutPayoff);
    
    // Store sample paths for visualization
    if (sampleIndices.has(i)) {
      allPaths.push(path);
    }
    
    // Accumulate for mean and variance
    callSum += discountedCallPayoff;
    putSum += discountedPutPayoff;
    callSumSq += discountedCallPayoff * discountedCallPayoff;
    putSumSq += discountedPutPayoff * discountedPutPayoff;
    
    // Store convergence data at intervals
    if ((i + 1) % Math.max(1, Math.floor(numSims / 100)) === 0 || i === numSims - 1) {
      const n = i + 1;
      const avgCall = callSum / n;
      const avgPut = putSum / n;
      convergenceData.numSims.push(n);
      convergenceData.callPrices.push(avgCall);
      convergenceData.putPrices.push(avgPut);
    }
  }
  
  // Calculate final prices and statistics
  const callPrice = callSum / numSims;
  const putPrice = putSum / numSims;
  
  // Standard error = std dev / sqrt(n)
  const callVariance = (callSumSq / numSims) - (callPrice * callPrice);
  const putVariance = (putSumSq / numSims) - (putPrice * putPrice);
  const callStdDev = Math.sqrt(callVariance);
  const putStdDev = Math.sqrt(putVariance);
  const callStdError = callStdDev / Math.sqrt(numSims);
  const putStdError = putStdDev / Math.sqrt(numSims);
  
  // 95% confidence interval (z = 1.96)
  const z = 1.96;
  const callCI: [number, number] = [
    callPrice - z * callStdError,
    callPrice + z * callStdError,
  ];
  const putCI: [number, number] = [
    putPrice - z * putStdError,
    putPrice + z * putStdError,
  ];
  
  return {
    callPrice,
    putPrice,
    callStdError,
    putStdError,
    callCI,
    putCI,
    paths: allPaths,
    terminalPrices,
    callPayoffs,
    putPayoffs,
    convergenceData,
  };
}

