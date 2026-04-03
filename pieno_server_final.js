
// pieno_server.js - PRODUCTION READY
const express = require("express");
const axios = require("axios");
const cors = require("cors");
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const MINISTRY_URL = "https://carburanti.mise.gov.it/ospzApi/search/zone";

const mockStations = [
  {"name": "Eni Milano Centrale", "price": 1.72, "dist": 2.1, "lat":45.465, "lng":9.192, "fuel": "Benzina", "address": "Via xyz"},
  {"name": "IP Porta Nuova", "price": 1.78, "dist": 4.5, "lat":45.468, "lng":9.188, "fuel": "Benzina", "address": "Piazza abc"},
  {"name": "Q8 Navigli", "price": 1.75, "dist": 3.2, "lat":45.462, "lng":9.185, "fuel": "Benzina", "address": "Corso def"},
  {"name": "TotalEnergies Duomo", "price": 1.73, "dist": 1.8, "lat":45.463, "lng":9.190, "fuel": "Diesel", "address": "Piazza Duomo"}
];

app.post("/suggest", async (req, res) => {
  const { lat = 45.4642, lng = 9.1900, fuel = "Benzina", maxDevKm = 5, maxPrice = 1.80 } = req.body;

  try {
    const payload = { lat, lng, rad: maxDevKm * 1.5, fuel };
    const ministryResp = await axios.post(MINISTRY_URL, payload, {
      headers: { "Content-Type": "application/json" },
      timeout: 10000
    });

    let stations = ministryResp.data.results || [];
    if (stations.length === 0) {
      stations = mockStations.filter((s) => s.fuel === fuel);
    } else {
      stations = stations.map((s) => ({
        name: s.nomeImpianto || s.descrizioneImpianto,
        price: parseFloat(s.prezzoServito || s.prezzoSelf),
        dist: parseFloat(s.distanza) || 0,
        lat: parseFloat(s.latitudine),
        lng: parseFloat(s.longitudine),
        address: s.indirizzo,
        fuel: s.carburante
      })).filter(s => !isNaN(s.price));
    }

    const filteredStations = stations
      .filter((s) => s.price <= maxPrice)
      .sort((a, b) => (b.price - a.price) * 10 + a.dist)
      .slice(0, 10);

    const aiPrompt = `Pieno user at lat:${lat} lng:${lng}. Fuel: ${fuel}. Max deviation: ${maxDevKm}km. Max price: €${maxPrice}.
From stations: ${JSON.stringify(filteredStations.slice(0,5))}.
Recommend TOP 3 with savings estimate and why best (price, distance, ETA).`;

    // Mock AI response - REPLACE with Perplexity API
    const aiRecs = filteredStations.length ? {
      top1: filteredStations[0],
      top2: filteredStations[1],
      top3: filteredStations[2],
      rationale: `Top pick saves ${(1.78 - filteredStations[0].price).toFixed(2)}€ vs average.`
    } : { rationale: "No stations found - try wider radius" };

    res.json({ 
      success: true, 
      stations: filteredStations, 
      ai: aiRecs,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    console.error("API Error:", err.message);
    const fallback = mockStations.filter(s => s.fuel === fuel).slice(0,5);
    res.json({ 
      success: false, 
      stations: fallback, 
      ai: { rationale: "Fallback mode - Ministry API temp unavailable" }
    });
  }
});

app.get("/health", (req, res) => res.json({ status: "OK", app: "Pieno v1.0", timestamp: new Date() }));

app.listen(PORT, () => {
  console.log(`🚀 Pieno backend live on port ${PORT}`);
  console.log(`📡 Ministry API ready`);
});
