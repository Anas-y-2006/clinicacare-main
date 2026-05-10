import { Stethoscope } from "lucide-react";
import { Link } from "react-router-dom";

export const Logo = ({ className = "" }: { className?: string }) => (
  <Link to="/" className={`inline-flex items-center gap-2 font-bold text-primary text-xl ${className}`}>
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary-soft">
      <Stethoscope className="h-4 w-4 text-primary" strokeWidth={2.5} />
    </span>
    ClinicaCare
  </Link>
);
