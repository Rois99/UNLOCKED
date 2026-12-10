import Navbar from '@/components/landing/Navbar';
import HeroSection from '@/components/landing/HeroSection';
import FeaturesSection from '@/components/landing/FeaturesSection';

export default function HomePage() {
  return (
    <main dir="ltr" className="min-h-screen bg-ink">
      <Navbar />
      <HeroSection />
      <FeaturesSection />
    </main>
  );
}
