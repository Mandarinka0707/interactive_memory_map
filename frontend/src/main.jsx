import React from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css'
import 'maplibre-gl/dist/maplibre-gl.css'
import './styles/base.css'
import './styles/journal.css'
import App from './App'

createRoot(document.getElementById('root')).render(<App />)
