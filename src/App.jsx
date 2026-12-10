import CalculatorSection from './components/calculator/CalculatorSection.jsx';
import Header from './components/site/Header.jsx';
import LocationSection from './components/site/LocationSection.jsx';
import { CtaBand, FaqSection, Footer, GuideSection } from './components/site/InfoSections.jsx';
import ProductStory from './components/site/ProductStory.jsx';
import SmoothScrollProvider from './components/site/SmoothScroll.jsx';
import TechSection from './components/site/TechSection.jsx';
import { CalculatorProvider } from './context/CalculatorContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';

/** Situs lengkap: beranda 3D, keunggulan, kalkulator, data teknis, panduan, lokasi cabang (peta 3D), FAQ */
export default function App() {
  return (
    <SmoothScrollProvider>
      <ToastProvider>
        <CalculatorProvider>
          <Header />
          <main>
            <ProductStory />
            <CalculatorSection variant="site" />
            <TechSection />
            <GuideSection />
            <LocationSection />
            <FaqSection />
            <CtaBand />
          </main>
          <Footer />
        </CalculatorProvider>
      </ToastProvider>
    </SmoothScrollProvider>
  );
}
