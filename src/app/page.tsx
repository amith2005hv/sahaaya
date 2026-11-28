import { SahaayaApp } from "@/components/SahaayaApp";
import { findPhotos } from "@/lib/photos";

// Read on each request so photos added to public/images show up without a rebuild.
export const dynamic = "force-dynamic";

export default function Page() {
  return <SahaayaApp photos={findPhotos()} />;
}
