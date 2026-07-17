import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import BrandLogo from "@/components/BrandLogo";
import { ArrowRight, Sparkles, QrCode, Bus, ChevronRight, MapPin, Phone, Mail } from "lucide-react";

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export default function PublicHomePage() {
  const [info, setInfo] = useState({});
  const [ann, setAnn] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [gal, setGal] = useState([]);

  useEffect(() => {
    axios.get(`${API}/public/temple-info`).then((r) => setInfo(r.data));
    axios.get(`${API}/public/announcements`).then((r) => setAnn(r.data));
    axios.get(`${API}/public/faqs`).then((r) => setFaqs(r.data));
    axios.get(`${API}/public/gallery`).then((r) => setGal(r.data));
  }, []);

  return (
    <div className="bg-[var(--bv-bg)]">
      {/* Hero */}
      <section className="relative min-h-[560px] flex items-center">
        <img src="https://images.pexels.com/photos/22890480/pexels-photo-22890480.jpeg" className="absolute inset-0 w-full h-full object-cover" alt=""/>
        <div className="absolute inset-0 bg-gradient-to-br from-[#1B4332ee] via-[#3d1a1a99] to-[#D03D2988]"/>
        <div className="relative z-10 max-w-6xl mx-auto px-6 py-16 grid grid-cols-1 md:grid-cols-2 gap-10 items-center w-full">
          <div className="text-white">
            <div className="flex items-center gap-3 mb-4">
              <BrandLogo size={64} />
              <div className="text-xs tracking-[0.3em] uppercase text-white/80">{info.temple_name || "Temple Administration"}</div>
            </div>
            <h1 className="font-serif-heritage text-5xl lg:text-7xl leading-none mt-3">
              Book your<br/>Battery Vehicle<br/>Wristband
            </h1>
            <p className="mt-4 text-white/85 text-base max-w-lg leading-relaxed">
              Skip the queue with QR-verified wristband tickets. Instant WhatsApp confirmation, secure Aadhaar-verified booking, and dedicated counters for VIPs & Protocol.
            </p>
            <div className="mt-8 flex gap-3 flex-wrap">
              <Link data-testid="cta-book-now" to="/devotee/login" className="bv-btn-primary flex items-center gap-2">
                Book Now <ArrowRight size={16}/>
              </Link>
              <Link data-testid="cta-staff-login" to="/login" className="bv-btn-outline bg-white/10 text-white border-white/30">
                Staff Login
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              { icon: QrCode, title: "QR Wristband", desc: "Zebra HC100 printed at counter" },
              { icon: Bus, title: "Battery Fleet", desc: "10+ eco-friendly vehicles" },
              { icon: Sparkles, title: "Protocol Booking", desc: "Manager-approved priority" },
              { icon: MapPin, title: "Live Slots", desc: "Real-time availability" },
            ].map((c) => (
              <div key={c.title} className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-xl p-4 text-white bv-fade-up">
                <c.icon size={20} className="text-[#FFD166] mb-2"/>
                <div className="font-semibold">{c.title}</div>
                <div className="text-xs text-white/70 mt-1">{c.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Announcements strip */}
      {ann.length > 0 && (
        <section className="max-w-6xl mx-auto px-6 py-10">
          <div className="bv-label-mini mb-3">Announcements</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ann.slice(0, 3).map((a) => (
              <div key={a.id} className="bv-card p-5 bv-fade-up" data-testid={`public-ann-${a.id}`}>
                <div className="font-serif-heritage text-xl">{a.title}</div>
                <p className="text-sm text-[var(--bv-ink-muted)] mt-2 leading-relaxed">{a.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Journey types */}
      <section className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
          <div>
            <div className="bv-label-mini text-[var(--bv-primary)]">Wristband Colors</div>
            <h2 className="font-serif-heritage text-4xl lg:text-5xl mt-2 leading-tight">Choose your journey type</h2>
            <p className="text-[var(--bv-ink-muted)] mt-3 text-sm max-w-md">
              Each journey type is issued a unique-colored wristband for quick visual verification by drivers.
            </p>
          </div>
          <div className="space-y-3">
            {[
              { c: "#2D6A4F", n: "Green", d: "Up Journey" },
              { c: "#0077B6", n: "Blue", d: "Down Journey" },
              { c: "#F4A261", n: "Orange", d: "Up & Down" },
              { c: "#D00000", n: "Red", d: "Protocol Booking" },
              { c: "#FFD166", n: "Yellow", d: "VIP" },
            ].map((r) => (
              <div key={r.n} className="bv-card p-4 flex items-center gap-3">
                <div className="w-12 h-12 rounded-lg" style={{ background: r.c }}/>
                <div><div className="font-semibold">{r.n}</div><div className="text-xs text-[var(--bv-ink-muted)]">{r.d}</div></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQs */}
      {faqs.length > 0 && (
        <section className="bg-white py-16 border-y border-[var(--bv-border)]">
          <div className="max-w-4xl mx-auto px-6">
            <div className="bv-label-mini">Support</div>
            <h2 className="font-serif-heritage text-4xl mt-2 mb-6">Frequently Asked Questions</h2>
            <div className="space-y-3">
              {faqs.map((f) => (
                <details key={f.id} className="bv-card p-4 group" data-testid={`public-faq-${f.id}`}>
                  <summary className="cursor-pointer font-medium flex items-center justify-between">
                    {f.question}
                    <ChevronRight size={16} className="transition-transform group-open:rotate-90"/>
                  </summary>
                  <p className="text-sm text-[var(--bv-ink-muted)] mt-2">{f.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Gallery */}
      {gal.length > 0 && (
        <section className="max-w-6xl mx-auto px-6 py-16">
          <div className="bv-label-mini">Moments</div>
          <h2 className="font-serif-heritage text-4xl mt-2 mb-6">Gallery</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {gal.map((g) => (
              <img key={g.id} src={g.image_url} alt={g.caption || ""} className="w-full h-40 object-cover rounded-lg"/>
            ))}
          </div>
        </section>
      )}

      {/* Contact / footer */}
      <footer className="bg-[#1B1917] text-[#EDE7DE] py-14 mt-10">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <BrandLogo size={44} />
              <div className="font-serif-heritage text-3xl text-[#FFE8C9]">{info.temple_name}</div>
            </div>
            <p className="text-white/60 text-sm mt-2 max-w-sm">Official Battery Vehicle booking portal. Enterprise ERP + CMS by Temple Administration.</p>
          </div>
          <div>
            <div className="bv-label-mini text-white/60 mb-2">Contact</div>
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2"><Phone size={12}/> 1800-000-000</div>
              <div className="flex items-center gap-2"><Mail size={12}/> info@temple.gov.in</div>
              <div className="flex items-center gap-2"><MapPin size={12}/> Temple Administration Office</div>
            </div>
          </div>
          <div>
            <div className="bv-label-mini text-white/60 mb-2">Access</div>
            <div className="space-y-1 text-sm">
              <Link to="/devotee/login" className="block hover:text-[#FFE8C9]" data-testid="footer-devotee">Devotee Booking</Link>
              <Link to="/login" className="block hover:text-[#FFE8C9]" data-testid="footer-staff">Staff Portal</Link>
              <Link to="/terms" className="block hover:text-[#FFE8C9]" data-testid="footer-terms">Terms</Link>
              <Link to="/privacy" className="block hover:text-[#FFE8C9]" data-testid="footer-privacy">Privacy</Link>
            </div>
          </div>
        </div>
        <div className="text-center text-xs text-white/40 mt-10 border-t border-white/5 pt-6">
          © {new Date().getFullYear()} {info.temple_name} · Battery Vehicle Wristband ERP
        </div>
      </footer>
    </div>
  );
}
