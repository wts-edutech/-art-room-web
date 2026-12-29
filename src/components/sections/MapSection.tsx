import { MapPin, ExternalLink } from "lucide-react";

export default function MapSection() {
  const googleMapsUrl =
    "https://www.google.com/maps/search/?api=1&query=%E0%B9%82%E0%B8%A3%E0%B8%87%E0%B9%80%E0%B8%A3%E0%B8%B5%E0%B8%A2%E0%B8%99%E0%B8%A7%E0%B8%8A%E0%B8%B4%E0%B8%A3%E0%B8%98%E0%B8%A3%E0%B8%A3%E0%B8%A1%E0%B8%AA%E0%B8%B2%E0%B8%98%E0%B8%B4%E0%B8%95";

  return (
    <section className="py-8 sm:py-16 md:py-24 bg-transparent relative">
      <div className="container mx-auto px-3 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-5 sm:mb-12 md:mb-16">
          <h2 className="text-xl sm:text-3xl md:text-5xl font-bold font-heading text-gray-900 mb-1 sm:mb-3 tracking-tight">
            แผนที่โรงเรียน
          </h2>
          <p className="text-gray-600 text-xs sm:text-base md:text-xl font-light">
            โรงเรียนวชิรธรรมสาธิต 1253 ซอยวชิรธรรมสาธิต 57 แขวงบางจาก เขตพระโขนง
          </p>
        </div>

        <div className="w-full max-w-5xl mx-auto rounded-2xl sm:rounded-3xl overflow-hidden shadow-xl border border-gray-100 bg-gray-50 h-[240px] sm:h-[360px] md:h-[480px] relative">
          <iframe
            src="https://maps.google.com/maps?q=โรงเรียนวชิรธรรมสาธิต&t=&z=15&ie=UTF8&iwloc=&output=embed"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="absolute inset-0 w-full h-full"
            title="แผนที่โรงเรียนวชิรธรรมสาธิต"
          ></iframe>
        </div>

        <div className="mt-4 sm:mt-6 flex justify-center">
          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full bg-white hover:bg-red-50 text-gray-800 hover:text-red-600 border border-gray-200 hover:border-red-200 text-xs sm:text-sm font-semibold shadow-2xs transition-all active:scale-95"
          >
            <MapPin className="w-4 h-4 text-red-600 shrink-0" />
            <span>เปิดนำทางใน Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          </a>
        </div>
      </div>
    </section>
  );
}
