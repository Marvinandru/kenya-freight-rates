import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { INITIAL_RATES, AIRLINES, AIRPORTS, COMMODITY_TYPES, calculateDailySpotRates } from '../data/initialRates';
import { INITIAL_SHIPMENTS, INITIAL_CLIENTS } from '../data/initialShipments';
import { dbService, authService, supabase, isSupabaseConfigured, mapRateFromDb, mapShipmentFromDb, mapClientFromDb } from '../lib/supabase';
import confetti from 'canvas-confetti';

const RatesContext = createContext();

const STORAGE_KEY = 'spedire_rates_v10';
const SHIPMENTS_KEY = 'spedire_shipments_v3';
const CLIENTS_KEY = 'spedire_clients_v2';
const AUTH_KEY = 'spedire_auth_user_v2';
const PROFIT_KEY = 'spedire_profit_margin_v3';
const TODAY_KEY = 'spedire_today_key_v10';
const LAST_UPDATED_KEY = 'spedire_last_updated_v10';
const LAST_CALC_KEY = 'spedire_last_calc_key_v10';

const EXCHANGE_RATE_USD_KES = 129.50;

// Calculate Produce Cost in 4 Categories:
// 1. KAA Handling Fees as 0.08$ * (price/Kg)
// 2. Board Fee - fixed 17$
// 3. Security SCC as 0.07$ * (price/Kg)
// 4. 16% VAT added to total
export const calculateProduceCostBreakdown = (pricePerKg = 1.0, weightKg = 1000) => {
  const price = Number(pricePerKg) || 1.0;
  const weight = Number(weightKg) || 1;
  const kaaHandling = Number((0.08 * price * weight).toFixed(2));
  const boardFee = 17.00;
  const securityScc = Number((0.07 * price * weight).toFixed(2));
  const subtotal = Number((kaaHandling + boardFee + securityScc).toFixed(2));
  const vat16 = Number((subtotal * 0.16).toFixed(2));
  const total = Number((subtotal + vat16).toFixed(2));

  return {
    kaaHandling,
    boardFee,
    securityScc,
    subtotal,
    vat16,
    total,
    effectivePerKg: Number((total / weight).toFixed(3))
  };
};

// Nairobi East Africa Time format: e.g. "4 Sept 2026, 12:45 EAT"
export const formatProduceDate = (date = new Date()) => {
  try {
    return new Intl.DateTimeFormat('en-KE', { 
      timeZone: 'Africa/Nairobi',
      day: 'numeric', 
      month: 'short', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date) + ' EAT';
  } catch (e) {
    return date.toLocaleDateString('en-KE', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' EAT';
  }
};

// Nairobi day key format: e.g. "2026-09-04"
export const getTodayKeyNairobi = (date = new Date()) => {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(date);
  } catch (e) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
};

export const isDateToday = (timestampOrDate) => {
  if (!timestampOrDate) return false;
  const target = new Date(Number(timestampOrDate));
  if (isNaN(target.getTime())) return false;
  return getTodayKeyNairobi(target) === getTodayKeyNairobi(new Date());
};

export const RatesProvider = ({ children }) => {
  // Supabase Connection Status
  const [isSupabaseConnected, setIsSupabaseConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  // Profit Margin per KG (Default $0.30 USD for business owner = $300.00 USD / Metric Ton)
  const [profitMarginPerKg, setProfitMarginPerKgState] = useState(() => {
    try {
      const saved = localStorage.getItem(PROFIT_KEY);
      if (saved !== null && !isNaN(Number(saved)) && Number(saved) >= 0.30) {
        return Number(saved);
      }
      return 0.30;
    } catch (e) {
      return 0.30;
    }
  });

  const setProfitMarginPerKg = (newMargin) => {
    setProfitMarginPerKgState(newMargin);
    if (isSupabaseConfigured) {
      dbService.updateSetting('profit_margin_per_kg', newMargin);
    }
  };

  // Base Airline Rates - Initialized with fallback, hydrated from Supabase
  const [rates, setRates] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const now = new Date();
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= INITIAL_RATES.length) {
          return calculateDailySpotRates(parsed, now);
        }
      }
      return calculateDailySpotRates(INITIAL_RATES, now);
    } catch (e) {
      return calculateDailySpotRates(INITIAL_RATES, new Date());
    }
  });

  // Shipments & Export Documents
  const [shipments, setShipments] = useState(() => {
    try {
      const saved = localStorage.getItem(SHIPMENTS_KEY);
      return saved ? JSON.parse(saved) : INITIAL_SHIPMENTS;
    } catch (e) {
      return INITIAL_SHIPMENTS;
    }
  });

  // Client accounts
  const [clients, setClients] = useState(() => {
    try {
      const saved = localStorage.getItem(CLIENTS_KEY);
      return saved ? JSON.parse(saved) : INITIAL_CLIENTS;
    } catch (e) {
      return INITIAL_CLIENTS;
    }
  });

  // Current Logged-in User
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTH_KEY);
      return saved ? JSON.parse(saved) : INITIAL_CLIENTS[0];
    } catch (e) {
      return INITIAL_CLIENTS[0];
    }
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [lastUpdated, setLastUpdated] = useState(() => {
    const fresh = formatProduceDate(new Date());
    try {
      localStorage.setItem(TODAY_KEY, getTodayKeyNairobi());
      localStorage.setItem(LAST_UPDATED_KEY, fresh);
    } catch (e) {}
    return fresh;
  });

  const [currencyMode, setCurrencyMode] = useState('USD');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('rates');
  const [selectedRouteForCalc, setSelectedRouteForCalc] = useState(null);
  const [selectedRouteForHistory, setSelectedRouteForHistory] = useState(null);
  const [selectedShipmentForModal, setSelectedShipmentForModal] = useState(null);
  const [notification, setNotification] = useState(null);

  // Flight Space Booking & Order Placement Modal State
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [selectedBookingRoute, setSelectedBookingRoute] = useState(null);

  const openBookingModal = (routeOrCarrier) => {
    setSelectedBookingRoute(routeOrCarrier);
    setIsBookingModalOpen(true);
  };

  const closeBookingModal = () => {
    setIsBookingModalOpen(false);
    setSelectedBookingRoute(null);
  };

  const showNotification = useCallback((msg, type = 'success') => {
    setNotification({ msg, type, id: Date.now() });
    setTimeout(() => setNotification(null), 4000);
  }, []);

  // --- SUPABASE DATA HYDRATION & SYNC ---
  useEffect(() => {
    let isMounted = true;

    async function hydrateFromSupabase() {
      if (!isSupabaseConfigured) return;
      setIsSyncing(true);

      try {
        // 1. Fetch Rates from Supabase
        const dbRates = await dbService.fetchRates();
        if (isMounted && dbRates && dbRates.length > 0) {
          const calculated = calculateDailySpotRates(dbRates, new Date());
          setRates(calculated);
          setIsSupabaseConnected(true);
        }

        // 2. Fetch Shipments from Supabase
        const dbShipments = await dbService.fetchShipments();
        if (isMounted && dbShipments && dbShipments.length > 0) {
          setShipments(dbShipments);
          setIsSupabaseConnected(true);
        }

        // 3. Fetch Clients from Supabase
        const dbClients = await dbService.fetchClients();
        if (isMounted && dbClients && dbClients.length > 0) {
          setClients(dbClients);
          // If currentUser is one of them, refresh currentUser
          if (currentUser) {
            const matched = dbClients.find(c => c.email.toLowerCase() === currentUser.email?.toLowerCase());
            if (matched) setCurrentUser(matched);
          }
          setIsSupabaseConnected(true);
        }

        // 4. Fetch App Settings (profit margin)
        const settings = await dbService.fetchSettings();
        if (isMounted && settings && settings.profit_margin_per_kg) {
          setProfitMarginPerKgState(Number(settings.profit_margin_per_kg));
        }

        if (isMounted) {
          setIsSupabaseConnected(true);
        }
      } catch (err) {
        console.warn('Initial Supabase hydration notice:', err);
      } finally {
        if (isMounted) setIsSyncing(false);
      }
    }

    hydrateFromSupabase();

    // Setup Supabase Realtime Channels for live collaborative multi-user updates
    let channel;
    if (isSupabaseConfigured) {
      try {
        channel = supabase
          .channel('public-freight-sync')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'shipments' },
            (payload) => {
              if (payload.eventType === 'INSERT') {
                const inserted = mapShipmentFromDb(payload.new);
                setShipments(prev => {
                  if (prev.some(s => s.id === inserted.id)) return prev;
                  return [inserted, ...prev];
                });
              } else if (payload.eventType === 'UPDATE') {
                const updated = mapShipmentFromDb(payload.new);
                setShipments(prev => prev.map(s => s.id === updated.id ? updated : s));
              } else if (payload.eventType === 'DELETE') {
                const deletedId = payload.old.id;
                setShipments(prev => prev.filter(s => s.id !== deletedId));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'rates' },
            (payload) => {
              if (payload.eventType === 'UPDATE') {
                const updatedRate = mapRateFromDb(payload.new);
                setRates(prev => prev.map(r => r.id === updatedRate.id ? { ...r, ...updatedRate } : r));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'app_settings' },
            (payload) => {
              if (payload.new && payload.new.key === 'profit_margin_per_kg') {
                setProfitMarginPerKgState(Number(payload.new.value));
              }
            }
          )
          .subscribe();
      } catch (e) {
        console.warn('Supabase Realtime subscription error:', e);
      }
    }

    return () => {
      isMounted = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, []);

  // LocalStorage Persistence Fallback
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rates));
    } catch (e) {}
  }, [rates]);

  useEffect(() => {
    try {
      localStorage.setItem(SHIPMENTS_KEY, JSON.stringify(shipments));
    } catch (e) {}
  }, [shipments]);

  useEffect(() => {
    try {
      localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients));
    } catch (e) {}
  }, [clients]);

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_KEY, JSON.stringify(currentUser));
    } catch (e) {}
  }, [currentUser]);

  useEffect(() => {
    try {
      localStorage.setItem(PROFIT_KEY, profitMarginPerKg.toString());
    } catch (e) {}
  }, [profitMarginPerKg]);

  // Helper to calculate quoted rate with profit margin per KG ($0.30/kg)
  const getSellingRate = (baseRate) => {
    if (baseRate === undefined || baseRate === null) return 0;
    return Number((Number(baseRate) + profitMarginPerKg).toFixed(2));
  };

  const getSellingRatePerMT = (baseRate) => {
    if (baseRate === undefined || baseRate === null) return 0;
    return Number(((Number(baseRate) + profitMarginPerKg) * 1000).toFixed(2));
  };

  const markupPerMT = Number((profitMarginPerKg * 1000).toFixed(2));

  // Refresh to today
  const refreshToToday = (showToast = true) => {
    setIsRefreshing(true);
    const now = new Date();
    const formatted = formatProduceDate(now);
    const currentTodayKey = getTodayKeyNairobi(now);

    setLastUpdated(formatted);
    try {
      localStorage.setItem(TODAY_KEY, currentTodayKey);
      localStorage.setItem(LAST_UPDATED_KEY, formatted);
      localStorage.setItem(LAST_CALC_KEY, currentTodayKey);
    } catch (e) {}

    setRates(prevRates => {
      const prevMap = new Map(prevRates.map(r => [r.id, r]));
      const merged = INITIAL_RATES.map(initItem => {
        const existing = prevMap.get(initItem.id);
        return existing ? { ...initItem, ...existing } : initItem;
      });
      return calculateDailySpotRates(merged, now);
    });

    setTimeout(() => {
      setIsRefreshing(false);
    }, 600);

    if (showToast) {
      showNotification(`Rates & spot validity refreshed on time: ${formatted}`, 'success');
    }
    return formatted;
  };

  // Day rollover detection & mount refresh
  useEffect(() => {
    const syncDailyProduceRates = (force = false) => {
      const now = new Date();
      const formatted = formatProduceDate(now);
      const currentTodayKey = getTodayKeyNairobi(now);
      const lastCalc = localStorage.getItem(LAST_CALC_KEY);

      setLastUpdated(formatted);
      try {
        localStorage.setItem(TODAY_KEY, currentTodayKey);
        localStorage.setItem(LAST_UPDATED_KEY, formatted);
      } catch (e) {}

      if (force || lastCalc !== currentTodayKey) {
        setRates(prevRates => {
          const prevMap = new Map(prevRates.map(r => [r.id, r]));
          const merged = INITIAL_RATES.map(initItem => {
            const existing = prevMap.get(initItem.id);
            return existing ? { ...initItem, ...existing } : initItem;
          });
          return calculateDailySpotRates(merged, now);
        });
        try {
          localStorage.setItem(LAST_CALC_KEY, currentTodayKey);
        } catch (e) {}
        if (lastCalc && lastCalc !== currentTodayKey) {
          showNotification(`📅 Daily produce spot rates recalculated and refreshed for ${formatted}!`, 'success');
        }
      }
    };

    syncDailyProduceRates(false);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncDailyProduceRates(false);
      }
    };

    window.addEventListener('focus', () => syncDailyProduceRates(false));
    document.addEventListener('visibilitychange', handleVisibility);
    const interval = setInterval(() => syncDailyProduceRates(false), 30 * 1000);

    return () => {
      window.removeEventListener('focus', () => syncDailyProduceRates(false));
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(interval);
    };
  }, [showNotification]);

  // Auth Functions with Supabase Auth (bcrypt-hashed in auth.users, never exposed in db tables)
  const login = async (email, password = '') => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (isSupabaseConfigured && password) {
      try {
        const res = await authService.signIn({ email: cleanEmail, password });
        if (res?.profile) {
          setCurrentUser(res.profile);
          setClients(prev => prev.some(c => c.email.toLowerCase() === cleanEmail) ? prev : [res.profile, ...prev]);
          setIsAuthModalOpen(false);
          showNotification(`Welcome back, ${res.profile.name} (${res.profile.companyName})!`, 'success');
          return true;
        }
      } catch (authErr) {
        console.warn('Supabase Auth signIn notice:', authErr.message);
        if (authErr.message?.includes('Invalid login credentials')) {
          showNotification('Invalid email or password. Please verify your credentials.', 'error');
          return false;
        }
        showNotification(authErr.message || 'Login failed. Please check credentials.', 'error');
        return false;
      }
    }

    // Quick demo login fallback
    const found = clients.find(c => c.email.toLowerCase() === cleanEmail);
    if (found) {
      setCurrentUser(found);
      setIsAuthModalOpen(false);
      showNotification(`Welcome back, ${found.name} (${found.companyName})!`, 'success');
      return true;
    }
    showNotification('Account not found. Please register first.', 'error');
    return false;
  };

  const signup = async ({ name, companyName, email, password, phone, hcdLicense, kephisReg, location }) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (isSupabaseConfigured) {
      try {
        const res = await authService.signUp({
          name,
          companyName,
          email: cleanEmail,
          password: password || 'ExportPass2026!',
          phone,
          hcdLicense,
          kephisReg,
          location
        });
        if (res?.profile) {
          setCurrentUser(res.profile);
          setClients(prev => [res.profile, ...prev.filter(c => c.id !== res.profile.id)]);
          setIsAuthModalOpen(false);
          showNotification(`Account created & signed in via Supabase Auth as ${cleanEmail}!`, 'success');
          return res.profile;
        }
      } catch (authErr) {
        console.error('Supabase Auth signUp error:', authErr);
        showNotification(authErr.message || 'Registration failed.', 'error');
        return null;
      }
    }

    // Fallback offline registration
    const newAcc = {
      id: `USR-${Date.now().toString().slice(-4)}`,
      name: name || cleanEmail.split('@')[0],
      companyName: companyName || 'Kenyan Fresh Produce Ltd',
      email: cleanEmail,
      phone: phone || '+254 700 000 000',
      hcdLicense: hcdLicense || 'HCDA-2026',
      kephisReg: kephisReg || 'KEPHIS-2026',
      accountType: 'Verified Produce & Meat Exporter',
      location: location || 'Nairobi, Kenya',
      joinedDate: 'Today'
    };
    setClients(prev => [newAcc, ...prev]);
    setCurrentUser(newAcc);
    setIsAuthModalOpen(false);
    showNotification(`Welcome to Spedire, ${newAcc.companyName}!`);
    return newAcc;
  };

  const logout = async () => {
    if (isSupabaseConfigured) {
      try {
        await authService.signOut();
      } catch (e) {}
    }
    setCurrentUser(null);
    localStorage.removeItem(AUTH_KEY);
    showNotification('Signed out of Spedire exporter portal.', 'info');
  };

  // Booking Approval & Advance Bank Payment Prompt State
  const [approvalPromptShipment, setApprovalPromptShipment] = useState(null);
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);

  const triggerApprovalNotice = (shipment) => {
    setApprovalPromptShipment(shipment);
    setIsApprovalModalOpen(true);
  };

  const closeApprovalNotice = () => {
    setIsApprovalModalOpen(false);
    setApprovalPromptShipment(null);
  };

  const approveShipment = (shipmentId, paymentMethodChoice = 'USD Bank Wire') => {
    let targetShipment = null;
    setShipments(prev =>
      prev.map(shp => {
        if (shp.id === shipmentId) {
          const updated = {
            ...shp,
            status: 'Approved • Advance Payment Pending',
            statusColor: 'emerald',
            paymentStatus: paymentMethodChoice === 'USD Wire Sent' ? 'USD Bank Wire Initiated' : 'Pending Advance USD Wire',
            paymentMethod: 'USD Bank Wire',
            approvedAt: formatProduceDate(new Date())
          };
          targetShipment = updated;
          return updated;
        }
        return shp;
      })
    );

    if (targetShipment) {
      if (isSupabaseConfigured) {
        dbService.updateShipment(shipmentId, {
          status: 'Approved • Advance Payment Pending',
          statusColor: 'emerald',
          paymentStatus: paymentMethodChoice === 'USD Wire Sent' ? 'USD Bank Wire Initiated' : 'Pending Advance USD Wire',
          paymentMethod: 'USD Bank Wire',
          approvedAt: formatProduceDate(new Date())
        });
      }
      triggerApprovalNotice(targetShipment);
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });
      } catch (e) {}
      showNotification(`Order for AWB ${targetShipment.awbNumber} approved! Please complete advance USD bank payment.`);
    }
  };

  const recordBankPayment = (shipmentId, referenceNumber) => {
    const bankRef = referenceNumber || `USD-WIRE-${Date.now().toString().slice(-6)}`;
    const paidAtStr = formatProduceDate(new Date());

    setShipments(prev =>
      prev.map(shp => {
        if (shp.id === shipmentId) {
          return {
            ...shp,
            status: 'Advance Payment Initiated / Verifying',
            statusColor: 'emerald',
            paymentStatus: 'USD Bank Wire Initiated',
            paymentMethod: 'USD Bank Wire',
            bankReference: bankRef,
            paidAt: paidAtStr
          };
        }
        return shp;
      })
    );

    if (isSupabaseConfigured) {
      dbService.updateShipment(shipmentId, {
        status: 'Advance Payment Initiated / Verifying',
        statusColor: 'emerald',
        paymentStatus: 'USD Bank Wire Initiated',
        paymentMethod: 'USD Bank Wire',
        bankReference: bankRef,
        paidAt: paidAtStr
      });
    }

    try {
      confetti({
        particleCount: 100,
        spread: 80,
        origin: { y: 0.6 }
      });
    } catch (e) {}
    showNotification(`USD bank wire recorded! Our JKIA cargo accounts desk is verifying your payment.`, 'success');
  };

  // Shipment & Document Functions
  const createShipment = (shipmentData, triggerNotice = true) => {
    const awbRand = Math.floor(10000 + Math.random() * 90000);
    const airlineCode = shipmentData.airlineCode || 'KQ';
    const awb = `${airlineCode}-0704-${awbRand}`;
    const weight = Number(shipmentData.chargeableWeight || shipmentData.grossWeight || 1000);
    const profit = Number((weight * profitMarginPerKg).toFixed(2));
    const quotedRate = Number((shipmentData.baseRatePerKg + profitMarginPerKg).toFixed(2));

    const newShipment = {
      id: `SHP-${Date.now().toString().slice(-6)}`,
      awbNumber: awb,
      clientEmail: currentUser?.email || 'guest@export.co.ke',
      clientCompany: currentUser?.companyName || 'Fresh Produce Exporter',
      origin: shipmentData.origin || 'NBO',
      destination: shipmentData.destination || 'AMS',
      commodity: shipmentData.commodity || 'avocados',
      commodityName: shipmentData.commodityName || 'Fresh Avocados',
      airlineId: shipmentData.airlineId || 'KQ',
      airlineName: shipmentData.airlineName || 'Kenya Airways Cargo',
      grossWeight: Number(shipmentData.grossWeight || 1000),
      chargeableWeight: weight,
      baseRatePerKg: shipmentData.baseRatePerKg,
      profitMarginPerKg: profitMarginPerKg,
      quotedRatePerKg: quotedRate,
      totalProfitUSD: profit,
      grandTotalUSD: Number(shipmentData.grandTotalUSD || (quotedRate * weight).toFixed(2)),
      flightNumber: shipmentData.flightNumber || `${airlineCode} ${Math.floor(100 + Math.random() * 900)}`,
      flightDate: shipmentData.flightDate || 'Tomorrow',
      status: shipmentData.status || 'Documents Uploaded • AWB Review',
      statusColor: shipmentData.statusColor || 'emerald',
      paymentStatus: shipmentData.paymentStatus || 'Pending Advance USD Wire',
      paymentMethod: 'USD Bank Wire',
      approvedAt: formatProduceDate(new Date()),
      createdAt: 'Just Now',
      documents: shipmentData.documents && shipmentData.documents.length > 0 
        ? shipmentData.documents 
        : [
            {
              id: `DOC-INV-${Date.now()}`,
              type: 'commercial_invoice',
              name: `Commercial Invoice (Consignment #${Math.floor(1000 + Math.random() * 9000)})`,
              fileName: `Invoice_${shipmentData.commodity || 'produce'}_${weight}kg.pdf`,
              fileSize: '310 KB',
              uploadedAt: 'Just Now',
              verified: true,
              issuer: currentUser?.companyName || 'Packhouse Exporter',
              icon: 'FileText'
            },
            {
              id: `DOC-PKL-${Date.now()}`,
              type: 'packing_list',
              name: 'Export Packing List & Weight Specification',
              fileName: `PackingList_${shipmentData.commodity || 'produce'}_${weight}kg.pdf`,
              fileSize: '240 KB',
              uploadedAt: 'Just Now',
              verified: true,
              issuer: currentUser?.companyName || 'Packhouse Exporter',
              icon: 'Box'
            },
            {
              id: `DOC-KPH-${Date.now()}`,
              type: 'kephis',
              name: `KEPHIS Phyto Certificate (#KE-2026-${Math.floor(1000 + Math.random() * 9000)})`,
              fileName: `KEPHIS_Certificate_${shipmentData.origin || 'NBO'}.pdf`,
              fileSize: '410 KB',
              uploadedAt: 'Just Now',
              verified: true,
              issuer: 'KEPHIS Plant Inspection Unit',
              icon: 'ShieldCheck'
            },
            {
              id: `DOC-AWB-${Date.now()}`,
              type: 'awb',
              name: `Air Waybill (BL) - Processing from Origin Docs`,
              fileName: `AWB_${awb.replace(/-/g, '_')}_Draft.pdf`,
              fileSize: '380 KB',
              uploadedAt: 'Processing',
              verified: false,
              issuer: 'Spedire Cargo Desk',
              icon: 'Plane'
            }
          ]
    };

    setShipments(prev => [newShipment, ...prev]);
    showNotification(`Shipment ${awb} booked! Please note advance payment requirements.`);

    if (isSupabaseConfigured) {
      dbService.insertShipment(newShipment);
    }
    
    if (triggerNotice) {
      triggerApprovalNotice(newShipment);
    }

    return newShipment;
  };

  const uploadDocument = (shipmentId, { type, name, fileName, fileSize, issuer }) => {
    let updatedDocsList = [];
    setShipments(prev =>
      prev.map(shp => {
        if (shp.id === shipmentId) {
          const newDoc = {
            id: `DOC-${Date.now().toString().slice(-6)}`,
            type: type || 'other',
            name: name || 'Export Document',
            fileName: fileName || `${name.replace(/\s+/g, '_')}.pdf`,
            fileSize: fileSize || `${Math.floor(200 + Math.random() * 500)} KB`,
            uploadedAt: 'Just Now',
            verified: true,
            issuer: issuer || (currentUser?.companyName || 'JKIA Cargo Agency'),
            icon: type === 'kephis' ? 'ShieldCheck' : type === 'awb' ? 'FileText' : 'Box'
          };
          updatedDocsList = [newDoc, ...shp.documents];
          return {
            ...shp,
            documents: updatedDocsList
          };
        }
        return shp;
      })
    );

    if (isSupabaseConfigured && updatedDocsList.length > 0) {
      dbService.updateShipment(shipmentId, { documents: updatedDocsList });
    }

    showNotification(`Document "${name}" uploaded & attached to shipment!`);
  };

  const deleteDocument = (shipmentId, docId) => {
    let updatedDocsList = [];
    setShipments(prev =>
      prev.map(shp => {
        if (shp.id === shipmentId) {
          updatedDocsList = shp.documents.filter(d => d.id !== docId);
          return {
            ...shp,
            documents: updatedDocsList
          };
        }
        return shp;
      })
    );

    if (isSupabaseConfigured) {
      dbService.updateShipment(shipmentId, { documents: updatedDocsList });
    }

    showNotification('Document removed.', 'info');
  };

  const updateShipmentStatus = (shipmentId, newStatus, newColor = 'emerald') => {
    setShipments(prev =>
      prev.map(shp => {
        if (shp.id === shipmentId) {
          return { ...shp, status: newStatus, statusColor: newColor };
        }
        return shp;
      })
    );

    if (isSupabaseConfigured) {
      dbService.updateShipment(shipmentId, { status: newStatus, statusColor: newColor });
    }

    showNotification(`Shipment status updated to "${newStatus}"!`);
  };

  // Rate Editing
  const updateRate = (id, updatedFields) => {
    setRates(prevRates => 
      prevRates.map(item => {
        if (item.id === id) {
          const oldRate1000 = item.rate1000kg;
          const newRate1000 = updatedFields.rate1000kg !== undefined ? updatedFields.rate1000kg : oldRate1000;
          
          let changeDirection = item.changeDirection;
          let changeAmount = item.changeAmount;
          
          if (newRate1000 !== oldRate1000) {
            const diff = Number((newRate1000 - oldRate1000).toFixed(2));
            changeAmount = diff;
            changeDirection = diff > 0 ? 'up' : diff < 0 ? 'down' : 'stable';
          }

          const history = [...(item.history7d || [oldRate1000])];
          if (newRate1000 !== oldRate1000) {
            history.push(newRate1000);
            if (history.length > 7) history.shift();
          }

          const updatedItem = {
            ...item,
            ...updatedFields,
            changeDirection,
            changeAmount,
            history7d: history
          };

          if (isSupabaseConfigured) {
            dbService.updateRate(id, updatedItem);
          }

          return updatedItem;
        }
        return item;
      })
    );
  };

  const applyBulkAdjustment = ({ airlineId, destinationRegion, commodity, deltaAmount, percentage }) => {
    const updatedRatesList = [];

    setRates(prevRates =>
      prevRates.map(item => {
        const airport = AIRPORTS[item.destination];
        const matchAirline = !airlineId || airlineId === 'all' || item.airlineId === airlineId;
        const matchRegion = !destinationRegion || destinationRegion === 'all' || airport?.region === destinationRegion;
        const matchCommodity = !commodity || commodity === 'all' || item.commodity === commodity;

        if (matchAirline && matchRegion && matchCommodity) {
          const adjust = (val) => {
            if (!val) return val;
            let newVal = val;
            if (deltaAmount) newVal += deltaAmount;
            if (percentage) newVal += val * (percentage / 100);
            return Number(Math.max(0.1, newVal).toFixed(2));
          };

          const oldRate1000 = item.rate1000kg;
          const newRate1000 = adjust(item.rate1000kg);
          const diff = Number((newRate1000 - oldRate1000).toFixed(2));
          
          const history = [...(item.history7d || [oldRate1000])];
          if (diff !== 0) {
            history.push(newRate1000);
            if (history.length > 7) history.shift();
          }

          const updated = {
            ...item,
            rate45kg: adjust(item.rate45kg),
            rate100kg: adjust(item.rate100kg),
            rate300kg: adjust(item.rate300kg),
            rate500kg: adjust(item.rate500kg),
            rate1000kg: newRate1000,
            changeDirection: diff > 0 ? 'up' : diff < 0 ? 'down' : 'stable',
            changeAmount: diff,
            history7d: history
          };
          updatedRatesList.push(updated);
          return updated;
        }
        return item;
      })
    );

    if (isSupabaseConfigured && updatedRatesList.length > 0) {
      dbService.bulkUpsertRates(updatedRatesList);
    }

    showNotification('Bulk produce rate adjustments applied successfully & saved to Supabase!');
  };

  const publishDailyRates = () => {
    const formattedDate = refreshToToday(false);

    try {
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
    } catch (e) {}

    showNotification(`Daily Produce Rates published officially for ${formattedDate}!`);
  };

  const resetToDefaults = () => {
    if (window.confirm('Reset all produce & cut flower rates to initial daily defaults? Any custom edits will be reverted.')) {
      const fresh = calculateDailySpotRates(INITIAL_RATES, new Date());
      setRates(fresh);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LAST_CALC_KEY);
      if (isSupabaseConfigured) {
        dbService.bulkUpsertRates(fresh);
      }
      showNotification('Fresh produce & cut flower rates restored to daily defaults.', 'info');
    }
  };

  // Profit Metrics
  const totalTonnageKg = shipments.reduce((sum, s) => sum + (Number(s.chargeableWeight) || 0), 0);
  const totalProfitEarnedUSD = shipments.reduce((sum, s) => sum + (Number(s.totalProfitUSD) || (s.chargeableWeight * profitMarginPerKg)), 0);

  return (
    <RatesContext.Provider
      value={{
        isSupabaseConnected,
        isSyncing,
        rates,
        lastUpdated,
        refreshToToday,
        isRefreshing,
        formatProduceDate,
        currencyMode,
        setCurrencyMode,
        exchangeRate: EXCHANGE_RATE_USD_KES,
        profitMarginPerKg,
        setProfitMarginPerKg,
        getSellingRate,
        getSellingRatePerMT,
        markupPerMT,
        currentUser,
        setCurrentUser,
        clients,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authMode,
        setAuthMode,
        login,
        signup,
        logout,
        shipments,
        createShipment,
        uploadDocument,
        deleteDocument,
        updateShipmentStatus,
        calculateProduceCostBreakdown,
        isBookingModalOpen,
        setIsBookingModalOpen,
        selectedBookingRoute,
        setSelectedBookingRoute,
        openBookingModal,
        closeBookingModal,
        approvalPromptShipment,
        isApprovalModalOpen,
        triggerApprovalNotice,
        closeApprovalNotice,
        approveShipment,
        recordBankPayment,
        totalTonnageKg,
        totalProfitEarnedUSD,
        isAdminOpen,
        setIsAdminOpen,
        activeTab,
        setActiveTab,
        selectedRouteForCalc,
        setSelectedRouteForCalc,
        selectedRouteForHistory,
        setSelectedRouteForHistory,
        selectedShipmentForModal,
        setSelectedShipmentForModal,
        notification,
        showNotification,
        updateRate,
        applyBulkAdjustment,
        publishDailyRates,
        resetToDefaults,
        airlines: AIRLINES,
        airports: AIRPORTS,
        commodities: COMMODITY_TYPES
      }}
    >
      {children}
    </RatesContext.Provider>
  );
};

export const useRates = () => {
  const context = useContext(RatesContext);
  if (!context) {
    throw new Error('useRates must be used within a RatesProvider');
  }
  return context;
};
