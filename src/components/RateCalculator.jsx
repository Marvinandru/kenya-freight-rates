import React, { useState, useEffect, useMemo } from 'react';
import { useRates } from '../context/RatesContext';
import { getAvailableFlightSpaceMT } from '../data/initialRates';
import { 
  Calculator, 
  Box, 
  Scale, 
  Plane, 
  ArrowRight, 
  Sparkles, 
  Check, 
  Copy, 
  Info, 
  ShieldCheck, 
  Clock, 
  Award,
  Download,
  Leaf,
  ThermometerSnowflake,
  Calendar,
  AlertTriangle,
  CreditCard
} from 'lucide-react';

export const RateCalculator = () => {
  const { 
    rates, 
    airlines, 
    airports, 
    commodities, 
    currencyMode, 
    exchangeRate,
    profitMarginPerKg,
    getSellingRate,
    getSellingRatePerMT,
    openBookingModal,
    calculateProduceCostBreakdown,
    selectedRouteForCalc,
    setSelectedRouteForCalc,
    createShipment,
    showNotification 
  } = useRates();

  // Calculator Form State
  const [origin, setOrigin] = useState(selectedRouteForCalc?.origin || 'NBO');
  const [destination, setDestination] = useState(selectedRouteForCalc?.destination || 'KWI');
  const [commodity, setCommodity] = useState(selectedRouteForCalc?.commodity || 'avocado');
  const [grossWeight, setGrossWeight] = useState(1200);
  
  // Dimensions mode: default to 'actual' so entering weights like 40kg works directly without phantom pallet weights
  const [dimensionMode, setDimensionMode] = useState('actual'); // 'actual' | 'dimensions' | 'cbm'
  const [length, setLength] = useState(40); // cm (carton / box)
  const [width, setWidth] = useState(30);  // cm
  const [height, setHeight] = useState(25); // cm
  const [pieces, setPieces] = useState(4);   // cartons
  const [customCbm, setCustomCbm] = useState(0.24);

  const [copiedQuote, setCopiedQuote] = useState(false);

  // Apply produce & meat preset (Arranged as: Cut Flowers, Avocado, Chillies, Herbs, Mangoes, Regular Meat, Sea Food Especially UAE, Passion Fruit, Congo 40kg)
  const applyProducePreset = (type) => {
    if (type === 'bzv_40kg') {
      setCommodity('flowers');
      setGrossWeight(40);
      setDestination('BZV');
      setDimensionMode('actual');
      setLength(40);
      setWidth(30);
      setHeight(25);
      setPieces(4);
    } else if (type === 'flowers' || type === 'cut_flowers') {
      setCommodity('flowers');
      setGrossWeight(1500);
      setLength(120);
      setWidth(100);
      setHeight(160);
      setPieces(2);
      setDimensionMode('dimensions');
      setDestination('AMS'); // Amsterdam FloraHolland Auction
    } else if (type === 'avocado') {
      setCommodity('avocado');
      setGrossWeight(1800);
      setLength(120);
      setWidth(100);
      setHeight(160);
      setPieces(2);
      setDimensionMode('dimensions');
      setDestination('AMS');
    } else if (type === 'chillies') {
      setCommodity('chillies');
      setGrossWeight(600);
      setLength(120);
      setWidth(80);
      setHeight(140);
      setPieces(1);
      setDestination('DXB');
    } else if (type === 'herbs') {
      setCommodity('herbs');
      setGrossWeight(500);
      setLength(120);
      setWidth(80);
      setHeight(120);
      setPieces(1);
      setDestination('CDG');
    } else if (type === 'mangoes') {
      setCommodity('mangoes');
      setGrossWeight(1200);
      setLength(120);
      setWidth(100);
      setHeight(150);
      setPieces(2);
      setDestination('MCT'); // Muscat, Oman
    } else if (type === 'meat' || type === 'meat_exports' || type === 'meat_regular') {
      setCommodity('meat');
      setGrossWeight(1500);
      setLength(120);
      setWidth(100);
      setHeight(150);
      setPieces(2);
      setDestination('KWI'); // Kuwait City
    } else if (type === 'seafood') {
      setCommodity('seafood');
      setGrossWeight(1200);
      setLength(120);
      setWidth(100);
      setHeight(140);
      setPieces(2);
      setDestination('DXB'); // Dubai, UAE Priority
    } else if (type === 'passion' || type === 'passion_fruit') {
      setCommodity('passion');
      setGrossWeight(1000);
      setLength(120);
      setWidth(80);
      setHeight(140);
      setPieces(2);
      setDestination('LHR');
    } else if (type === 'pineapple') {
      setCommodity('pineapple');
      setGrossWeight(2000);
      setLength(120);
      setWidth(100);
      setHeight(160);
      setPieces(3);
      setDestination('BRU');
    }
    showNotification(`Applied ${type.replace('_', ' ').toUpperCase()} cargo shipping preset!`);
  };

  useEffect(() => {
    if (selectedRouteForCalc) {
      setOrigin(selectedRouteForCalc.origin);
      setDestination(selectedRouteForCalc.destination);
      setCommodity(selectedRouteForCalc.commodity);
    }
  }, [selectedRouteForCalc]);

  // Volume & Chargeable Weight Math
  const { volumeCbm, volumetricWeight, chargeableWeight, densityRatio } = useMemo(() => {
    const gross = Number(grossWeight) || 0;

    // In 'actual' mode, no volumetric penalty is applied (ideal for loose cartons, sample boxes like 40kg)
    if (dimensionMode === 'actual') {
      const standardDensity = commodity === 'flowers' ? 120 : 175;
      const estimatedCbm = Number((gross / standardDensity).toFixed(2));
      return {
        volumeCbm: estimatedCbm,
        volumetricWeight: gross,
        chargeableWeight: gross,
        densityRatio: standardDensity
      };
    }

    let cbm = 0;
    if (dimensionMode === 'dimensions') {
      const singleVolM3 = (Number(length) * Number(width) * Number(height)) / 1000000;
      cbm = singleVolM3 * Number(pieces);
    } else {
      cbm = Number(customCbm) || 0;
    }

    const volWeight = Number((cbm * 166.67).toFixed(1));
    const chargeable = Math.max(gross, volWeight);
    const density = cbm > 0 ? (gross / cbm).toFixed(1) : 0;

    return {
      volumeCbm: Number(cbm.toFixed(2)),
      volumetricWeight: volWeight,
      chargeableWeight: Number(chargeable.toFixed(1)),
      densityRatio: density
    };
  }, [dimensionMode, length, width, height, pieces, customCbm, grossWeight, commodity]);

  // Find all airlines operating this route & commodity
  const matchedCarriers = useMemo(() => {
    const matching = rates.filter(r => 
      r.origin === origin && 
      r.destination === destination && 
      (r.commodity === commodity ||
       (commodity === 'passion' && r.commodity === 'passion_fruit') ||
       (commodity === 'passion_fruit' && r.commodity === 'passion') ||
       (commodity === 'meat' && (r.commodity === 'meat_exports' || r.commodity === 'meat_regular')) ||
       (commodity === 'meat_regular' && (r.commodity === 'meat' || r.commodity === 'meat_exports'))
      )
    );

    return matching.map(item => {
      const airline = airlines.find(a => a.id === item.airlineId) || { name: item.airlineId, code: item.airlineId };
      
      let baseRatePerKg = item.rate1000kg;
      let tierApplied = '+1000kg (Bulk MT)';

      if (chargeableWeight < 100) {
        baseRatePerKg = item.rate45kg || item.rate100kg;
        tierApplied = '+45kg';
      } else if (chargeableWeight < 300) {
        baseRatePerKg = item.rate100kg;
        tierApplied = '+100kg';
      } else if (chargeableWeight < 500) {
        baseRatePerKg = item.rate300kg;
        tierApplied = '+300kg';
      } else if (chargeableWeight < 1000) {
        baseRatePerKg = item.rate500kg;
        tierApplied = '+500kg';
      } else {
        baseRatePerKg = item.rate1000kg;
        tierApplied = '+1000kg (1 MT)';
      }

      // Quoted rate seamlessly includes the profit margin (never indicated to client)
      const quotedRatePerKg = Number((baseRatePerKg + profitMarginPerKg).toFixed(2));
      const quotedRatePerMT = Number((quotedRatePerKg * 1000).toFixed(2));
      
      // Calculate Produce Cost in 4 Categories:
      // 1. KAA Handling Fees as 0.08$ * (price/Kg)
      // 2. Board Fee - fixed 17$
      // 3. Security SCC as 0.07$ * (price/Kg)
      // 4. 16% VAT added to total
      const feeBreakdown = calculateProduceCostBreakdown(quotedRatePerKg, chargeableWeight);

      // Check whether weight * quoted rate is less than airline minimum charge
      const calculatedBaseFreight = Number((quotedRatePerKg * chargeableWeight).toFixed(2));
      const minChargeVal = Number(item.minCharge) || 0;
      const isMinChargeApplied = minChargeVal > 0 && calculatedBaseFreight < minChargeVal;
      const totalBaseFreight = Math.max(minChargeVal, calculatedBaseFreight);
      
      const totalFuel = Number(((item.fuelSurcharge || 0.38) * chargeableWeight).toFixed(2));
      const grandTotalUSD = Number((totalBaseFreight + totalFuel + feeBreakdown.total).toFixed(2));
      const effectiveAllInPerKg = Number((grandTotalUSD / (chargeableWeight || 1)).toFixed(2));
      const effectiveAllInPerMT = Number((effectiveAllInPerKg * 1000).toFixed(2));

      const spaceAvailableMT = getAvailableFlightSpaceMT(item);

      return {
        ...item,
        airlineName: airline.name,
        airlineCode: airline.code,
        airlineLogoBg: airline.logoBg,
        tierApplied: isMinChargeApplied ? 'Airline Min Charge' : tierApplied,
        isMinChargeApplied,
        minChargeVal,
        calculatedBaseFreight,
        baseRatePerKg,
        quotedRatePerKg,
        quotedRatePerMT,
        feeBreakdown,
        spaceAvailableMT,
        totalBaseFreight,
        totalFuel,
        grandTotalUSD,
        effectiveAllInPerKg,
        effectiveAllInPerMT
      };
    }).sort((a, b) => a.grandTotalUSD - b.grandTotalUSD);
  }, [rates, origin, destination, commodity, chargeableWeight, airlines, profitMarginPerKg, calculateProduceCostBreakdown]);

  // Selected best recommendation
  const bestQuote = matchedCarriers[0];

  const handleCopyBreakdown = () => {
    if (!bestQuote) return;
    const text = `SPEDIRE CARGO FREIGHT QUOTE:
Route: ${origin} ➔ ${destination} (${airports[destination]?.city || destination})
Commodity: ${commodities.find(c => c.id === commodity)?.name || commodity}
Gross / Chargeable Weight: ${grossWeight} KG / ${chargeableWeight} KG
Preferred Carrier: ${bestQuote.airlineName} (${bestQuote.airlineCode})
Available Flight Space: ${bestQuote.spaceAvailableMT} MT Hold Space Left
Quoted Rate (+1000kg MT): $${bestQuote.quotedRatePerMT.toLocaleString()}/MT ($${bestQuote.quotedRatePerKg.toFixed(2)}/kg)
Base Airfreight: $${bestQuote.totalBaseFreight.toFixed(2)}
Fuel Surcharge (FSC): $${bestQuote.totalFuel.toFixed(2)}
Local Handling & Taxes: $${bestQuote.feeBreakdown.total.toFixed(2)} (JKIA Handling: $${bestQuote.feeBreakdown.kaaHandling}, AWB & Board Fee: $${bestQuote.feeBreakdown.boardFee}, Security SCC: $${bestQuote.feeBreakdown.securityScc}, 16% VAT: $${bestQuote.feeBreakdown.vat16})
ESTIMATED ALL-IN TOTAL: $${bestQuote.grandTotalUSD.toLocaleString()} ($${bestQuote.effectiveAllInPerKg}/kg)
Payment: 100% Advance Payment via USD Bank Wire
Notice: Bookings assured with 3 days advance confirmation`;

    navigator.clipboard.writeText(text);
    setCopiedQuote(true);
    showNotification('Produce airfreight quotation copied to clipboard!');
    setTimeout(() => setCopiedQuote(false), 2500);
  };

  const formatPrice = (usdVal) => {
    if (!usdVal && usdVal !== 0) return '-';
    if (currencyMode === 'KES') {
      return `KSh ${(usdVal * exchangeRate).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
    }
    return `$${Number(usdVal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const handleCopyQuote = (carrier) => {
    const dest = airports[destination]?.name || destination;
    const commObj = commodities.find(c => c.id === commodity);
    const weightInMT = (chargeableWeight / 1000).toFixed(2);
    const text = `✈️ *SPEDIRE | FRESH PRODUCE & MEAT AIR FREIGHT QUOTE* 🇰🇪
━━━━━━━━━━━━━━━━━━━━━━━━━━━
📍 *Route:* ${origin} (JKIA Nairobi) ➔ ${destination} (${dest})
🌱 *Commodity:* ${commObj?.name} (${commObj?.tempRange})
⚖️ *Actual Gross Weight:* ${grossWeight} KG (${(grossWeight / 1000).toFixed(2)} MT)
📐 *Dimensions/Volume:* ${volumeCbm} CBM (${volumetricWeight} Vol. KG)
🎯 *Chargeable Weight:* ${chargeableWeight} KG (${weightInMT} MT)
━━━━━━━━━━━━━━━━━━━━━━━━━━━
✈️ *Airline Carrier:* ${carrier.airlineName} (${carrier.airlineCode})
💰 *Quoted Rate / MT:* $${carrier.quotedRatePerMT.toLocaleString()} / MT ($${carrier.quotedRatePerKg.toFixed(2)} / KG)
📦 *Available Cargo Space:* ${carrier.spaceAvailableMT} MT Left on Flight (Verified)
⛽ *FSC Fuel + Local Terminal Fees Included*
💵 *Total Landed Air Freight:* $${carrier.grandTotalUSD.toFixed(2)} USD (All-In: $${carrier.effectiveAllInPerMT.toFixed(2)} / MT • $${carrier.effectiveAllInPerKg.toFixed(2)} / KG)
⏱️ *Transit Duration:* ${carrier.transitTime} | ${carrier.frequency}
━━━━━━━━━━━━━━━━━━━━━━━━━━━
🌿 *Pre-Cooling & KEPHIS / Veterinary Export Clearance Ready*
📅 *Rates Verified for Today via Spedire*`;

    navigator.clipboard.writeText(text);
    setCopiedQuote(carrier.id);
    showNotification(`Quotation for ${carrier.airlineName} copied!`);
    setTimeout(() => setCopiedQuote(false), 3000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold mb-2">
          <Calculator className="w-3.5 h-3.5" />
          <span>Volumetric & All-In Landed Airfreight Calculator</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Commercial Cargo Rate & Local Fee Estimator
        </h2>
        <p className="text-sm text-slate-300 mt-1">
          Estimate landed air freight for Avocados, Chillies, Herbs, Mangoes, Regular Meat, Sea Food (UAE Express) & Passion Fruit, and compare all 12 airline quotes instantly.
        </p>

        {/* Produce & Meat Quick Presets (Exact Order: Cut Flowers -> Avocado -> Chillies -> Herbs -> Mangoes -> Regular Meat -> Sea Food -> Passion Fruit) */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400">Quick Presets:</span>
          <button
            onClick={() => applyProducePreset('bzv_40kg')}
            className="px-3 py-1 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 rounded-lg text-xs font-semibold transition-all shadow-sm"
          >
            🇨🇬 Congo Brazzaville (40 KG Sample Box)
          </button>
          <button
            onClick={() => applyProducePreset('flowers')}
            className="px-3 py-1 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/30 text-rose-300 rounded-lg text-xs font-medium transition-all"
          >
            🌹 Cut Flowers (1,500 KG • AMS)
          </button>
          <button
            onClick={() => applyProducePreset('avocado')}
            className="px-3 py-1 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/30 text-emerald-300 rounded-lg text-xs font-medium transition-all"
          >
            🥑 Avocados (1,800 KG • AMS)
          </button>
          <button
            onClick={() => applyProducePreset('chillies')}
            className="px-3 py-1 bg-rose-950/80 hover:bg-rose-900 border border-rose-500/30 text-rose-300 rounded-lg text-xs font-medium transition-all"
          >
            🌶️ Chillies (600 KG • DXB)
          </button>
          <button
            onClick={() => applyProducePreset('herbs')}
            className="px-3 py-1 bg-teal-950/80 hover:bg-teal-900 border border-teal-500/30 text-teal-300 rounded-lg text-xs font-medium transition-all"
          >
            🌿 Herbs (500 KG • CDG)
          </button>
          <button
            onClick={() => applyProducePreset('mangoes')}
            className="px-3 py-1 bg-amber-950/80 hover:bg-amber-900 border border-amber-500/30 text-amber-300 rounded-lg text-xs font-medium transition-all"
          >
            🥭 Mangoes (1,200 KG • MCT Oman)
          </button>
          <button
            onClick={() => applyProducePreset('meat')}
            className="px-3 py-1 bg-red-950/80 hover:bg-red-900 border border-red-500/30 text-red-300 rounded-lg text-xs font-medium transition-all"
          >
            🥩 Regular Meat (1,500 KG • KWI Kuwait)
          </button>
          <button
            onClick={() => applyProducePreset('seafood')}
            className="px-3 py-1 bg-sky-950/80 hover:bg-sky-900 border border-sky-500/30 text-sky-300 rounded-lg text-xs font-medium transition-all"
          >
            🦞 Sea Food (1,200 KG • DXB Dubai — UAE Express)
          </button>
          <button
            onClick={() => applyProducePreset('passion')}
            className="px-3 py-1 bg-purple-950/80 hover:bg-purple-900 border border-purple-500/30 text-purple-300 rounded-lg text-xs font-medium transition-all"
          >
            🟣 Passion Fruit (1,000 KG • LHR)
          </button>
          <button
            onClick={() => applyProducePreset('pineapple')}
            className="px-3 py-1 bg-yellow-950/80 hover:bg-yellow-900 border border-yellow-500/30 text-yellow-300 rounded-lg text-xs font-medium transition-all"
          >
            🍍 Pineapples (2,000 KG • BRU)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Shipment Parameters Form */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-panel p-6 rounded-2xl border border-slate-800 shadow-xl">
            <h3 className="text-base font-bold text-white mb-4 flex items-center gap-2">
              <Box className="w-4 h-4 text-emerald-400" />
              1. Shipment Specifications
            </h3>

            <div className="space-y-4 text-xs">
              {/* Departure */}
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Departure Airport (Kenya)</label>
                <select
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-medium focus:border-emerald-500 focus:outline-none"
                >
                  <option value="NBO">Nairobi - Jomo Kenyatta International (NBO / JKIA)</option>
                  <option value="MBA">Mombasa - Moi International Airport (MBA)</option>
                  <option value="EDL">Eldoret - Eldoret International Airport (EDL)</option>
                </select>
              </div>

              {/* Destination */}
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Destination Airport</label>
                <select
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-medium focus:border-emerald-500 focus:outline-none"
                >
                  <optgroup label="Middle East & Gulf (Kuwait, Oman, UAE, Qatar, Saudi Arabia)">
                    <option value="KWI">Kuwait City, Kuwait (KWI - Kuwait Intl)</option>
                    <option value="MCT">Muscat, Oman (MCT - Muscat Intl)</option>
                    <option value="DXB">Dubai, UAE (DXB - International)</option>
                    <option value="DOH">Doha, Qatar (DOH - Hamad)</option>
                    <option value="JED">Jeddah, Saudi Arabia (JED - King Abdulaziz)</option>
                    <option value="RUH">Riyadh, Saudi Arabia (RUH - King Khalid)</option>
                    <option value="SHJ">Sharjah, UAE (SHJ)</option>
                  </optgroup>
                  <optgroup label="Central Asia & CIS (Kazakhstan)">
                    <option value="ALA">Almaty, Kazakhstan (ALA - Almaty Intl)</option>
                    <option value="NQZ">Astana, Kazakhstan (NQZ - Nursultan Nazarbayev)</option>
                  </optgroup>
                  <optgroup label="Europe (Italy, Netherlands, UK, Germany, France)">
                    <option value="MXP">Milan, Italy (MXP - Malpensa Intl)</option>
                    <option value="FCO">Rome, Italy (FCO - Leonardo da Vinci–Fiumicino)</option>
                    <option value="AMS">Amsterdam, Netherlands (AMS - Schiphol)</option>
                    <option value="LHR">London Heathrow, UK (LHR)</option>
                    <option value="FRA">Frankfurt, Germany (FRA)</option>
                    <option value="BRU">Brussels, Belgium (BRU)</option>
                    <option value="CDG">Paris, France (CDG)</option>
                  </optgroup>
                  <optgroup label="Asia & Far East">
                    <option value="CAN">Guangzhou, China (CAN)</option>
                    <option value="BOM">Mumbai, India (BOM)</option>
                  </optgroup>
                  <optgroup label="Americas & Africa">
                    <option value="JFK">New York, USA (JFK)</option>
                    <option value="BZV">Brazzaville, Congo (BZV - Maya-Maya Intl)</option>
                    <option value="JNB">Johannesburg, South Africa (JNB)</option>
                    <option value="EBB">Entebbe, Uganda (EBB)</option>
                  </optgroup>
                </select>
              </div>

              {/* Commodity */}
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Fresh Produce Commodity</label>
                <select
                  value={commodity}
                  onChange={(e) => setCommodity(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-medium focus:border-emerald-500 focus:outline-none"
                >
                  {commodities.map(c => (
                    <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
                  ))}
                </select>
              </div>

              {/* Gross Weight */}
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="font-semibold text-slate-300">Actual Gross Weight (Produce + Packaging)</label>
                  <span className="font-mono text-emerald-400 font-bold">{grossWeight} KG</span>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    step="10"
                    value={grossWeight}
                    onChange={(e) => setGrossWeight(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                    placeholder="e.g. 1200"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">KG</span>
                </div>
              </div>
            </div>
          </div>

          {/* Dimensions & Pallet Math */}
          <div className="glass-panel p-6 rounded-2xl border border-slate-800 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-teal-400" />
                2. Weight & Dimensions Rating
              </h3>

              <div className="flex flex-wrap bg-slate-900 border border-slate-700 rounded-lg p-0.5 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setDimensionMode('actual')}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    dimensionMode === 'actual' ? 'bg-emerald-500 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  ⚖️ Actual Weight (Direct)
                </button>
                <button
                  type="button"
                  onClick={() => setDimensionMode('dimensions')}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    dimensionMode === 'dimensions' ? 'bg-emerald-500 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  📦 Boxes / Pallets (LxWxH)
                </button>
                <button
                  type="button"
                  onClick={() => setDimensionMode('cbm')}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    dimensionMode === 'cbm' ? 'bg-emerald-500 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  📐 Direct CBM
                </button>
              </div>
            </div>

            {dimensionMode === 'actual' ? (
              <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-xs space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Billed Strictly by Actual Weight ({grossWeight} KG)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Cargo is charged on its exact gross weight of <strong>{grossWeight} KG</strong>. Standard produce density is applied without volumetric airfreight penalties. Minimum airline charges apply if total base freight is under the airline threshold.
                </p>
              </div>
            ) : dimensionMode === 'dimensions' ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-1.5 mb-1">
                  <span className="text-[11px] text-slate-400">Presets:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setLength(40);
                      setWidth(30);
                      setHeight(25);
                      setPieces(Math.max(1, Math.ceil(grossWeight / 10)));
                    }}
                    className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all"
                  >
                    📦 Export Cartons (40×30×25cm)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLength(120);
                      setWidth(100);
                      setHeight(160);
                      setPieces(Math.max(1, Math.ceil(grossWeight / 600)));
                    }}
                    className="text-[10px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-all"
                  >
                    🏗️ Air Pallet (120×100×160cm)
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-slate-400 mb-1">Length (cm)</label>
                    <input
                      type="number"
                      value={length}
                      onChange={(e) => setLength(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono text-xs focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Width (cm)</label>
                    <input
                      type="number"
                      value={width}
                      onChange={(e) => setWidth(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono text-xs focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Height (cm)</label>
                    <input
                      type="number"
                      value={height}
                      onChange={(e) => setHeight(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white font-mono text-xs focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 mb-1">Number of Produce Boxes / Cartons / Pallets</label>
                  <input
                    type="number"
                    min="1"
                    value={pieces}
                    onChange={(e) => setPieces(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono text-xs focus:border-emerald-500"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Total Volume in Cubic Meters (CBM)</label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.05"
                    value={customCbm}
                    onChange={(e) => setCustomCbm(Number(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono text-sm focus:border-emerald-500"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-xs">CBM (m³)</span>
                </div>
              </div>
            )}

            {/* Diagnostic */}
            <div className="mt-4 p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between items-center text-slate-400">
                <span>Rating Mode:</span>
                <span className="font-mono text-white font-semibold capitalize">
                  {dimensionMode === 'actual' ? 'Actual Gross Weight' : dimensionMode === 'dimensions' ? 'Carton / Pallet Volumetric' : 'Direct CBM Volumetric'}
                </span>
              </div>
              {dimensionMode !== 'actual' && (
                <>
                  <div className="flex justify-between items-center text-slate-400">
                    <span>Total Volume:</span>
                    <span className="font-mono text-white font-semibold">{volumeCbm} CBM</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-400">
                    <span>Volumetric Weight (1:167):</span>
                    <span className="font-mono text-amber-400 font-semibold">{volumetricWeight} KG</span>
                  </div>
                </>
              )}
              <div className="flex justify-between items-center text-slate-400">
                <span>Actual Gross Weight:</span>
                <span className="font-mono text-emerald-400 font-semibold">{grossWeight} KG</span>
              </div>
              <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                <span className="font-bold text-white">Billable Chargeable Weight:</span>
                <span className="font-mono text-sm font-extrabold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded border border-emerald-500/20">
                  {chargeableWeight} KG
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Multi-Airline Quote Comparison */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Plane className="w-5 h-5 text-emerald-400" />
              Available Produce Carrier Quotes ({matchedCarriers.length})
            </h3>
            <span className="text-xs text-slate-400">
              Ranked by Lowest Landed Freight
            </span>
          </div>

          {/* 3 Days Space Assurance & Advance Payment Advisory */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-sky-950/60 via-slate-900 to-amber-950/50 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-2 text-sky-300 font-medium">
              <Calendar className="w-4 h-4 text-sky-400 shrink-0" />
              <span><strong>Crucial Space Rule:</strong> Request quotes & book at least 3 days in advance for guaranteed JKIA flight capacity.</span>
            </div>
            <div className="flex items-center gap-1.5 text-amber-300 font-mono text-[11px] shrink-0 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>100% Advance Payment via USD Bank Wire</span>
            </div>
          </div>

          {matchedCarriers.length === 0 ? (
            <div className="glass-panel p-8 rounded-2xl border border-slate-800 text-center">
              <Leaf className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <h4 className="text-base font-bold text-white">No Direct Rates for this Produce Lane</h4>
              <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                No direct rates found for {origin} ➔ {destination} ({commodity}). Try Amsterdam (AMS), London (LHR), Dubai (DXB), or Jeddah (JED).
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {matchedCarriers.map((carrier, index) => {
                const isBestValue = index === 0;
                const isCopied = copiedQuote === carrier.id;

                return (
                  <div
                    key={carrier.id}
                    className={`glass-panel p-5 rounded-2xl border transition-all hover:border-emerald-500/40 relative overflow-hidden ${
                      isBestValue 
                        ? 'border-emerald-500/50 bg-gradient-to-r from-emerald-950/20 via-slate-900/90 to-slate-900/90' 
                        : 'border-slate-800'
                    }`}
                  >
                    {isBestValue && (
                      <div className="absolute top-0 right-0 bg-gradient-to-l from-emerald-500 to-teal-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl-xl shadow-md flex items-center gap-1">
                        <Award className="w-3 h-3" /> BEST VALUE PRODUCE SPOT
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      {/* Carrier Details */}
                      <div className="flex items-start gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm font-mono border ${carrier.airlineLogoBg}`}>
                          {carrier.airlineCode}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-extrabold text-base text-white">{carrier.airlineName}</h4>
                            <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                              carrier.isMinChargeApplied 
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' 
                                : 'bg-slate-800 text-slate-300'
                            }`}>
                              {carrier.tierApplied}
                            </span>
                            <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border flex items-center gap-1 ${
                              carrier.spaceAvailableMT <= 8
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            }`}>
                              📦 {carrier.spaceAvailableMT} MT Space Available
                            </span>
                          </div>
                          <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-2 font-mono">
                            {carrier.isMinChargeApplied ? (
                              <span className="text-amber-300 font-bold bg-amber-500/10 px-1.5 py-0.5 rounded text-[11px] border border-amber-500/20">
                                Min. Airline Base Charge: {formatPrice(carrier.minChargeVal)} (weight rate would be {formatPrice(carrier.calculatedBaseFreight)})
                              </span>
                            ) : (
                              <>
                                <span className="text-emerald-300 font-bold">
                                  {formatPrice(carrier.quotedRatePerMT)} / MT
                                </span>
                                <span className="text-slate-500">•</span>
                                <span className="text-slate-300">
                                  {formatPrice(carrier.quotedRatePerKg)} / KG ({carrier.tierApplied})
                                </span>
                              </>
                            )}
                            <span className="text-slate-500">•</span>
                            <span className="flex items-center gap-1 text-slate-400">
                              <Clock className="w-3 h-3 text-emerald-400" /> {carrier.transitTime}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Total Cost */}
                      <div className="text-left sm:text-right">
                        <div className="text-xs text-slate-400">
                          Total Landed Freight ({chargeableWeight >= 1000 ? `${(chargeableWeight / 1000).toFixed(2)} MT` : `${chargeableWeight} KG`})
                        </div>
                        <div className="text-2xl font-mono font-extrabold text-emerald-400">
                          {formatPrice(carrier.grandTotalUSD)}
                        </div>
                        <div className="text-[11px] font-mono text-slate-300">
                          All-In: <span className="text-teal-300 font-bold">{formatPrice(carrier.effectiveAllInPerMT)} / MT</span>
                          <span className="text-slate-500 mx-1">•</span>
                          <span>{formatPrice(carrier.effectiveAllInPerKg)} / KG</span>
                        </div>
                      </div>
                    </div>

                    {/* Produce Cost & Freight Breakdown */}
                    <div className="mt-4 pt-3 border-t border-slate-800/80">
                      <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Leaf className="w-3 h-3 text-emerald-400" />
                        <span>Freight & Produce Cost Breakdown (4 Categories + FSC)</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[11px] font-mono bg-slate-950/60 p-2.5 rounded-xl">
                        <div>
                          <span className="text-slate-500 block text-[10px]">
                            Base Freight {carrier.isMinChargeApplied ? '(Min Charge)' : `@$${carrier.quotedRatePerKg}/kg`}:
                          </span>
                          <span className={`font-semibold ${carrier.isMinChargeApplied ? 'text-amber-300' : 'text-slate-200'}`}>
                            {formatPrice(carrier.totalBaseFreight)}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[10px]">Fuel (FSC):</span>
                          <span className="text-slate-200">{formatPrice(carrier.totalFuel)}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[10px]">1. JKIA Handling:</span>
                          <span className="text-slate-200">{formatPrice(carrier.feeBreakdown?.kaaHandling)}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[10px]">2. AWB & Board Fee:</span>
                          <span className="text-slate-200">{formatPrice(carrier.feeBreakdown?.boardFee)}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[10px]">3. Security SCC:</span>
                          <span className="text-slate-200">{formatPrice(carrier.feeBreakdown?.securityScc)}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block text-[10px]">4. 16% VAT:</span>
                          <span className="text-amber-400 font-bold">{formatPrice(carrier.feeBreakdown?.vat16)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="text-[11px] text-slate-400 flex items-center gap-1">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Valid for Today’s Produce Booking • Advance Booking Space Assurance</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopyQuote(carrier)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-xs transition-all ${
                            isCopied
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                          }`}
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          {isCopied ? 'Copied Quote!' : 'Copy Quotation'}
                        </button>

                        <button
                          onClick={() => {
                            const commObj = commodities.find(c => c.id === commodity);
                            openBookingModal({
                              ...carrier,
                              origin,
                              destination,
                              commodity,
                              commodityName: commObj?.name || commodity,
                              grossWeight,
                              chargeableWeight,
                              baseRatePerKg: carrier.baseRatePerKg,
                              quotedRatePerKg: carrier.quotedRatePerKg,
                              grandTotalUSD: carrier.grandTotalUSD,
                              flightDate: '3 Days Ahead (Space Confirmed)'
                            });
                          }}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-bold text-xs bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-600/30 transition-all active:scale-95 cursor-pointer"
                          title="Verify space availability and book airline cargo space"
                        >
                          <Plane className="w-3.5 h-3.5" />
                          <span>Book Space / Place Order</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
