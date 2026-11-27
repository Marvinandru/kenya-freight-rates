import { createClient } from '@supabase/supabase-js';
import { INITIAL_RATES } from '../src/data/initialRates.js';
import { INITIAL_SHIPMENTS, INITIAL_CLIENTS } from '../src/data/initialShipments.js';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://uhaiqfgantasoeaghbco.supabase.co';
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVoYWlxZmdhbnRhc29lYWdoYmNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODkxMjA2MDUsImV4cCI6MjEwNDY5NjYwNX0.Q8bzlSUsXMqOC8V9fA4WKuwJsV9-88DCBWZNpfKe2FQ';

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

function mapRateToDb(r) {
  return {
    id: r.id,
    airline_id: r.airlineId || r.airline_id || 'KQ',
    airline_name: r.airlineName || r.airline_name || 'Airline',
    origin: r.origin || 'NBO',
    destination: r.destination,
    commodity: r.commodity,
    rate_45kg: r.rate45kg !== undefined ? r.rate45kg : 0,
    rate_100kg: r.rate100kg !== undefined ? r.rate100kg : 0,
    rate_300kg: r.rate300kg !== undefined ? r.rate300kg : 0,
    rate_500kg: r.rate500kg !== undefined ? r.rate500kg : 0,
    rate_1000kg: r.rate1000kg !== undefined ? r.rate1000kg : 0,
    min_charge: r.minCharge !== undefined ? r.minCharge : 150.00,
    handling_fee_per_kg: r.handlingFeePerKg !== undefined ? r.handlingFeePerKg : 0.08,
    security_fee_per_kg: r.securityFeePerKg !== undefined ? r.securityFeePerKg : 0.07,
    fuel_surcharge_per_kg: r.fuelSurchargePerKg !== undefined ? r.fuelSurchargePerKg : 0.45,
    transit_days: r.transitDays || 'Direct',
    cutoff_time: r.cutoffTime || '18:00 EAT',
    flight_frequency: r.flightFrequency || 'Daily',
    aircraft_type: r.aircraftType || 'Freighter / Belly',
    temperature_control: r.temperatureControl || 'Reefer +2°C to +4°C',
    valid_until: r.validUntil || null,
    change_direction: r.changeDirection || 'stable',
    change_amount: r.changeAmount !== undefined ? r.changeAmount : 0,
    history_7d: r.history7d || [],
    notes: r.notes || null
  };
}

function mapShipmentToDb(s) {
  return {
    id: s.id,
    awb_number: s.awbNumber,
    client_email: s.clientEmail,
    client_company: s.clientCompany,
    origin: s.origin || 'NBO',
    destination: s.destination,
    commodity: s.commodity,
    commodity_name: s.commodityName,
    airline_id: s.airlineId,
    airline_name: s.airlineName,
    gross_weight: s.grossWeight,
    chargeable_weight: s.chargeableWeight,
    base_rate_per_kg: s.baseRatePerKg,
    profit_margin_per_kg: s.profitMarginPerKg || 0.30,
    quoted_rate_per_kg: s.quotedRatePerKg,
    total_profit_usd: s.totalProfitUSD,
    grand_total_usd: s.grandTotalUSD,
    flight_number: s.flightNumber,
    flight_date: s.flightDate,
    status: s.status,
    status_color: s.statusColor || 'emerald',
    payment_status: s.paymentStatus || 'Pending Advance USD Wire',
    payment_method: s.paymentMethod || 'USD Bank Wire',
    bank_reference: s.bankReference || null,
    approved_at: s.approvedAt || null,
    paid_at: s.paidAt || null,
    documents: s.documents || []
  };
}

function mapClientToDb(c) {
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
    joined_date: c.joinedDate || 'Today'
  };
}

async function seed() {
  console.log('Seeding Supabase database...');

  // 1. Seed Clients
  console.log(`Seeding ${INITIAL_CLIENTS.length} clients...`);
  const clientRows = INITIAL_CLIENTS.map(mapClientToDb);
  const { error: clientErr } = await supabase.from('clients').upsert(clientRows, { onConflict: 'id' });
  if (clientErr) console.error('Error seeding clients:', clientErr);
  else console.log('Clients seeded successfully.');

  // 2. Seed Shipments
  console.log(`Seeding ${INITIAL_SHIPMENTS.length} shipments...`);
  const shipmentRows = INITIAL_SHIPMENTS.map(mapShipmentToDb);
  const { error: shipmentErr } = await supabase.from('shipments').upsert(shipmentRows, { onConflict: 'id' });
  if (shipmentErr) console.error('Error seeding shipments:', shipmentErr);
  else console.log('Shipments seeded successfully.');

  // 3. Seed Settings
  console.log('Seeding app_settings...');
  const settingsRows = [
    { key: 'profit_margin_per_kg', value: 0.30 },
    { key: 'exchange_rate_usd_kes', value: 129.50 }
  ];
  const { error: settingsErr } = await supabase.from('app_settings').upsert(settingsRows, { onConflict: 'key' });
  if (settingsErr) console.error('Error seeding settings:', settingsErr);
  else console.log('Settings seeded successfully.');

  // 4. Seed Rates in batches of 100
  console.log(`Seeding ${INITIAL_RATES.length} rates in batches...`);
  const rateRows = INITIAL_RATES.map(mapRateToDb);
  const BATCH_SIZE = 100;
  for (let i = 0; i < rateRows.length; i += BATCH_SIZE) {
    const batch = rateRows.slice(i, i + BATCH_SIZE);
    const { error: rateErr } = await supabase.from('rates').upsert(batch, { onConflict: 'id' });
    if (rateErr) {
      console.error(`Error seeding rates batch ${i} - ${i + batch.length}:`, rateErr);
    } else {
      console.log(`Seeded rates ${i + 1} to ${i + batch.length}`);
    }
  }

  console.log('Database seeding finished!');
}

seed().catch(err => {
  console.error('Fatal seeding error:', err);
  process.exit(1);
});
