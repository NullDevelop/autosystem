import { cn } from "@/lib/utils";

/** Porca sextavada: o furo faz as vezes do "O". */
export function Logo({ className }: { className?: string }) {
  return (
    <div className={cn("relative size-10 flex-shrink-0", className)}>
      <svg
        viewBox="0 0 100 100"
        xmlns="http://www.w3.org/2000/svg"
        className="size-full"
        aria-hidden="true"
      >
        <path
          d="M50 3 L91 26.5 V73.5 L50 97 L9 73.5 V26.5 Z M50 28 a22 22 0 1 0 0.01 0 Z"
          fillRule="evenodd"
          className="fill-primary"
        />
      </svg>
    </div>
  );
}
