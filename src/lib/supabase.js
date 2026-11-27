import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://uhaiqfgantasoeaghbco.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVoYWlxZmdhbnRhc29lYWdoYmNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkxMjA2MDUsImV4cCI6MjEwNDY5NjYwNX0.Q8bzlSUsXMqOC8V9fA4WKuwJsV9-88DCBWZNpfKe2FQ';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

// Data Mappers: Database (snake_case) <-> Frontend (camelCase)

export function mapRateFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    airlineId: row.airline_id,
    airlineName: row.airline_name,
    origin: row.origin,
    destination: row.destination,
    commodity: row.commodity,
    rate45kg: Number(row.rate_45kg),
    rate100kg: Number(row.rate_100kg),
    rate300kg: Number(row.rate_300kg),
    rate500kg: Number(row.rate_500kg),
    rate1000kg: Number(row.rate_1000kg),
    minCharge: Number(row.min_charge),
    handlingFeePerKg: Number(row.handling_fee_per_kg),
    securityFeePerKg: Number(row.security_fee_per_kg),
    fuelSurchargePerKg: Number(row.fuel_surcharge_per_kg),
    transitDays: row.transit_days,
    cutoffTime: row.cutoff_time,
    flightFrequency: row.flight_frequency,
    aircraftType: row.aircraft_type,
    temperatureControl: row.temperature_control,
    validUntil: row.valid_until,
    changeDirection: row.change_direction || 'stable',
    changeAmount: Number(row.change_amount || 0),
    history7d: Array.isArray(row.history_7d) ? row.history_7d : [],
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export function mapRateToDb(item) {
  if (!item) return null;
  return {
    id: item.id,
    airline_id: item.airlineId || item.airline_id,
    airline_name: item.airlineName || item.airline_name,
    origin: item.origin || 'NBO',
    destination: item.destination,
    commodity: item.commodity,
    rate_45kg: item.rate45kg !== undefined ? item.rate45kg : 0,
    rate_100kg: item.rate100kg !== undefined ? item.rate100kg : 0,
    rate_300kg: item.rate300kg !== undefined ? item.rate300kg : 0,
    rate_500kg: item.rate500kg !== undefined ? item.rate500kg : 0,
    rate_1000kg: item.rate1000kg !== undefined ? item.rate1000kg : 0,
    min_charge: item.minCharge !== undefined ? item.minCharge : 150.00,
    handling_fee_per_kg: item.handlingFeePerKg !== undefined ? item.handlingFeePerKg : 0.08,
    security_fee_per_kg: item.securityFeePerKg !== undefined ? item.securityFeePerKg : 0.07,
    fuel_surcharge_per_kg: item.fuelSurchargePerKg !== undefined ? item.fuelSurchargePerKg : 0.45,
    transit_days: item.transitDays,
    cutoff_time: item.cutoffTime,
    flight_frequency: item.flightFrequency,
    aircraft_type: item.aircraftType,
    temperature_control: item.temperatureControl,
    valid_until: item.validUntil || null,
    change_direction: item.changeDirection || 'stable',
    change_amount: item.changeAmount !== undefined ? item.changeAmount : 0,
    history_7d: Array.isArray(item.history7d) ? item.history7d : [],
    notes: item.notes || null,
    updated_at: new Date().toISOString()
  };
}

export function mapShipmentFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    awbNumber: row.awb_number,
    clientEmail: row.client_email,
    clientCompany: row.client_company,
    origin: row.origin,
    destination: row.destination,
    commodity: row.commodity,
    commodityName: row.commodity_name,
    airlineId: row.airline_id,
    airlineName: row.airline_name,
    grossWeight: Number(row.gross_weight),
    chargeableWeight: Number(row.chargeable_weight),
    baseRatePerKg: Number(row.base_rate_per_kg),
    profitMarginPerKg: Number(row.profit_margin_per_kg),
    quotedRatePerKg: Number(row.quoted_rate_per_kg),
    totalProfitUSD: Number(row.total_profit_usd),
    grandTotalUSD: Number(row.grand_total_usd),
    flightNumber: row.flight_number,
    flightDate: row.flight_date,
    status: row.status,
    statusColor: row.status_color || 'emerald',
    paymentStatus: row.payment_status,
    paymentMethod: row.payment_method,
    bankReference: row.bank_reference,
    approvedAt: row.approved_at,
    paidAt: row.paid_at,
    documents: Array.isArray(row.documents) ? row.documents : [],
    createdAt: row.created_at
  };
}

export function mapShipmentToDb(item) {
  if (!item) return null;
  return {
    id: item.id,
    awb_number: item.awbNumber,
    client_email: item.clientEmail,
    client_company: item.clientCompany,
    origin: item.origin || 'NBO',
    destination: item.destination,
    commodity: item.commodity,
    commodity_name: item.commodityName,
    airline_id: item.airlineId,
    airline_name: item.airlineName,
    gross_weight: item.grossWeight,
    chargeable_weight: item.chargeableWeight,
    base_rate_per_kg: item.baseRatePerKg,
    profit_margin_per_kg: item.profitMarginPerKg,
    quoted_rate_per_kg: item.quotedRatePerKg,
    total_profit_usd: item.totalProfitUSD,
    grand_total_usd: item.grandTotalUSD,
    flight_number: item.flightNumber,
    flight_date: item.flightDate,
    status: item.status,
    status_color: item.statusColor,
    payment_status: item.paymentStatus,
    payment_method: item.paymentMethod,
    bank_reference: item.bankReference || null,
    approved_at: item.approvedAt || null,
    paid_at: item.paidAt || null,
    documents: Array.isArray(item.documents) ? item.documents : [],
    updated_at: new Date().toISOString()
  };
}

export function mapClientFromDb(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    companyName: row.company_name,
    email: row.email,
    phone: row.phone,
    hcdLicense: row.hcd_license,
    kephisReg: row.kephis_reg,
    accountType: row.account_type,
    location: row.location,
    joinedDate: row.joined_date
  };
}

export function mapClientToDb(c) {
  if (!c) return null;
  return {
    id: c.id,
    name: c.name,
    company_name: c.companyName,
    email: c.email,
    phone: c.phone || '',
    hcd_license: c.hcdLicense || '',
    kephis_reg: c.kephisReg || '',
    account_type: c.accountType || 'Produce & Meat Exporter',
    location: c.location || 'Nairobi / JKIA Hub',
    joined_date: c.joinedDate || 'Today',
    updated_at: new Date().toISOString()
  };
}

// Supabase Auth Service APIs (bcrypt-hashed passwords stored securely in auth.users)
export const authService = {
  async signUp({ email, password, name, companyName, phone, hcdLicense, kephisReg, location }) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          name: name || cleanEmail.split('@')[0],
          company_name: companyName || 'Fresh Produce Exporter Ltd',
          phone: phone || '',
          hcd_license: hcdLicense || '',
          kephis_reg: kephisReg || '',
          location: location || 'Nairobi, Kenya',
          account_type: 'Produce & Meat Exporter'
        }
      }
    });
    if (error) throw error;

    const profile = {
      id: data.user?.id || `USR-${Date.now().toString().slice(-4)}`,
      name: name || cleanEmail.split('@')[0],
      companyName: companyName || 'Fresh Produce Exporter Ltd',
      email: cleanEmail,
      phone: phone || '',
      hcdLicense: hcdLicense || '',
      kephisReg: kephisReg || '',
      accountType: 'Produce & Meat Exporter',
      location: location || 'Nairobi, Kenya',
      joinedDate: 'Today'
    };

    // Store exporter business profile in public.clients (NO passwords stored here!)
    await dbService.upsertClient(profile);
    return { user: data.user, session: data.session, profile };
  },

  async signIn({ email, password }) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password
    });
    if (error) throw error;

    // Fetch exporter business profile from public.clients
    let profile = null;
    try {
      const { data: clientRow } = await supabase
        .from('clients')
        .select('*')
        .eq('email', cleanEmail)
        .maybeSingle();
      if (clientRow) {
        profile = mapClientFromDb(clientRow);
      }
    } catch (e) {}

    if (!profile && data.user) {
      const meta = data.user.user_metadata || {};
      profile = {
        id: data.user.id,
        name: meta.name || cleanEmail.split('@')[0],
        companyName: meta.company_name || `${cleanEmail.split('@')[0].toUpperCase()} Exports Ltd`,
        email: cleanEmail,
        phone: meta.phone || '',
        hcdLicense: meta.hcd_license || '',
        kephisReg: meta.kephis_reg || '',
        accountType: meta.account_type || 'Produce & Meat Exporter',
        location: meta.location || 'Nairobi / JKIA Hub',
        joinedDate: 'Today'
      };
      await dbService.upsertClient(profile);
    }

    return { user: data.user, session: data.session, profile };
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return true;
  },

  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) return null;
    return data.session;
  }
};

// Database Service APIs

export const dbService = {
  async fetchRates() {
    try {
      const { data, error } = await supabase
        .from('rates')
        .select('*')
        .order('commodity', { ascending: true })
        .order('destination', { ascending: true });
      if (error) throw error;
      return data.map(mapRateFromDb);
    } catch (err) {
      console.warn('Supabase fetchRates error:', err);
      return null;
    }
  },

  async updateRate(id, partial) {
    try {
      const dbPayload = {};
      if (partial.rate45kg !== undefined) dbPayload.rate_45kg = partial.rate45kg;
      if (partial.rate100kg !== undefined) dbPayload.rate_100kg = partial.rate100kg;
      if (partial.rate300kg !== undefined) dbPayload.rate_300kg = partial.rate300kg;
      if (partial.rate500kg !== undefined) dbPayload.rate_500kg = partial.rate500kg;
      if (partial.rate1000kg !== undefined) dbPayload.rate_1000kg = partial.rate1000kg;
      if (partial.changeDirection !== undefined) dbPayload.change_direction = partial.changeDirection;
      if (partial.changeAmount !== undefined) dbPayload.change_amount = partial.changeAmount;
      if (partial.history7d !== undefined) dbPayload.history_7d = partial.history7d;
      if (partial.validUntil !== undefined) dbPayload.valid_until = partial.validUntil;
      if (partial.notes !== undefined) dbPayload.notes = partial.notes;
      dbPayload.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('rates')
        .update(dbPayload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return mapRateFromDb(data);
    } catch (err) {
      console.error('Supabase updateRate error:', err);
      return null;
    }
  },

  async bulkUpsertRates(ratesList) {
    try {
      const rows = ratesList.map(mapRateToDb);
      const { error } = await supabase.from('rates').upsert(rows, { onConflict: 'id' });
      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Supabase bulkUpsertRates error:', err);
      return false;
    }
  },

  async fetchShipments() {
    try {
      const { data, error } = await supabase
        .from('shipments')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data.map(mapShipmentFromDb);
    } catch (err) {
      console.warn('Supabase fetchShipments error:', err);
      return null;
    }
  },

  async insertShipment(shipment) {
    try {
      const row = mapShipmentToDb(shipment);
      const { data, error } = await supabase
        .from('shipments')
        .insert([row])
        .select()
        .single();
      if (error) throw error;
      return mapShipmentFromDb(data);
    } catch (err) {
      console.error('Supabase insertShipment error:', err);
      return null;
    }
  },

  async updateShipment(shipmentId, updates) {
    try {
      const dbPayload = {};
      if (updates.status !== undefined) dbPayload.status = updates.status;
      if (updates.statusColor !== undefined) dbPayload.status_color = updates.statusColor;
      if (updates.paymentStatus !== undefined) dbPayload.payment_status = updates.paymentStatus;
      if (updates.paymentMethod !== undefined) dbPayload.payment_method = updates.paymentMethod;
      if (updates.bankReference !== undefined) dbPayload.bank_reference = updates.bankReference;
      if (updates.approvedAt !== undefined) dbPayload.approved_at = updates.approvedAt;
      if (updates.paidAt !== undefined) dbPayload.paid_at = updates.paidAt;
      if (updates.documents !== undefined) dbPayload.documents = updates.documents;
      dbPayload.updated_at = new Date().toISOString();

      const { data, error } = await supabase
        .from('shipments')
        .update(dbPayload)
        .eq('id', shipmentId)
        .select()
        .single();
      if (error) throw error;
      return mapShipmentFromDb(data);
    } catch (err) {
      console.error('Supabase updateShipment error:', err);
      return null;
    }
  },

  async deleteShipment(shipmentId) {
    try {
      const { error } = await supabase
        .from('shipments')
        .delete()
        .eq('id', shipmentId);
      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Supabase deleteShipment error:', err);
      return false;
    }
  },

  async fetchClients() {
    try {
      const { data, error } = await supabase
        .from('clients')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data.map(mapClientFromDb);
    } catch (err) {
      console.warn('Supabase fetchClients error:', err);
      return null;
    }
  },

  async upsertClient(client) {
    try {
      const row = mapClientToDb(client);
      const { data, error } = await supabase
        .from('clients')
        .upsert([row], { onConflict: 'id' })
        .select()
        .single();
      if (error) throw error;
      return mapClientFromDb(data);
    } catch (err) {
      console.error('Supabase upsertClient error:', err);
      return null;
    }
  },

  async fetchSettings() {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('*');
      if (error) throw error;
      const settingsMap = {};
      data.forEach(s => {
        settingsMap[s.key] = s.value;
      });
      return settingsMap;
    } catch (err) {
      console.warn('Supabase fetchSettings error:', err);
      return null;
    }
  },

  async updateSetting(key, value) {
    try {
      const { error } = await supabase
        .from('app_settings')
        .upsert([{ key, value, updated_at: new Date().toISOString() }], { onConflict: 'key' });
      if (error) throw error;
      return true;
    } catch (err) {
      console.error('Supabase updateSetting error:', err);
      return false;
    }
  }
};
