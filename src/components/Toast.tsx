interface ToastProps {
    message: string;
    visible: boolean;
}

export function Toast({ message, visible }: ToastProps) {
    return (
        <div
            aria-live="polite"
            className={`fixed top-[max(1.25rem,env(safe-area-inset-top))] md:top-7 left-1/2 -translate-x-1/2 max-w-[calc(100vw-2rem)] truncate text-center px-5 py-2 rounded-full bg-[#141416]/88 border border-white/12 text-[#f4f4f5] text-xs md:text-sm font-medium backdrop-blur-xl z-[60] pointer-events-none transition-all duration-250 ${
                visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2.5'
            }`}
        >
            {message}
        </div>
    );
}
