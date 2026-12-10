import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import CatalogApp from '@/components/CatalogApp'
import { ToastProvider } from '@/components/ui'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <CatalogApp />
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
)
