import { company } from "@/config/company";

/** Nome da marca com o final em destaque. A tipografia vem de quem usa. */
export function Wordmark({
  accentClassName = "text-primary",
}: {
  accentClassName?: string;
}) {
  return (
    <>
      {company.brand.slice(0, 2)}
      <span className={accentClassName}>{company.brand.slice(2)}</span>
    </>
  );
}
