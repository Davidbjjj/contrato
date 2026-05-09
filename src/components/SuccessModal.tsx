import React from "react";
import { motion, AnimatePresence } from "motion/react";
import { CheckCircle2, PartyPopper, ArrowRight, Rocket, Clipboard } from "lucide-react";

interface SuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
  contractYaml?: string;
}

export const SuccessModal: React.FC<SuccessModalProps> = ({ 
  isOpen, 
  onClose,
  title = "Build Approved",
  message = "The target release has been successfully staged and is ready for deployment.",
  contractYaml
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
          />
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-[0_30px_60px_rgba(37,99,235,0.2)]"
          >
            <div className="p-8 flex flex-col items-center text-center">
              <div className="relative mb-6">
                <motion.div 
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring" }}
                  className="w-16 h-16 bg-emerald-500 rounded-full flex items-center justify-center shadow-[0_0_40px_rgba(16,185,129,0.4)]"
                >
                  <CheckCircle2 className="w-8 h-8 text-white" />
                </motion.div>
                <div className="absolute -top-1 -right-1">
                  <motion.div 
                    animate={{ rotate: [360, 0] }}
                    transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                  >
                    <PartyPopper className="w-5 h-5 text-yellow-400" />
                  </motion.div>
                </div>
              </div>

              <h3 className="text-xl font-black text-white uppercase tracking-wider mb-2">
                {title}
              </h3>
              <p className="text-slate-400 text-[10px] font-medium leading-relaxed mb-6 px-4">
                {message}
              </p>

              {contractYaml && (
                <div className="w-full mb-8 text-left">
                  <div className="flex items-center justify-between mb-2 px-2">
                    <span className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Final Contract Preview</span>
                    <div className="flex items-center gap-3">
                      <span className="text-[9px] font-mono text-blue-400 uppercase">output.yaml</span>
                      <button 
                        onClick={() => {
                          navigator.clipboard.writeText(contractYaml);
                          // We could add a temporary "Copied!" state here if wanted
                        }}
                        className="text-[9px] font-bold text-slate-400 hover:text-white transition-colors flex items-center gap-1 uppercase"
                      >
                       <Clipboard className="w-3 h-3" /> Copy
                      </button>
                    </div>
                  </div>
                  <div className="bg-[#0d1117] border border-slate-800 rounded-xl p-4 h-48 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800">
                    <pre className="font-mono text-[10px] text-slate-300 leading-relaxed">
                      {contractYaml}
                    </pre>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 w-full">
                <button 
                  onClick={onClose}
                  className="flex items-center justify-center gap-2 w-full py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all"
                >
                  <ArrowRight className="w-3 h-3 rotate-180" />
                  Editor
                </button>
                <button 
                  onClick={onClose}
                  className="flex items-center justify-center gap-2 w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-[10px] font-bold uppercase tracking-widest transition-all shadow-lg shadow-blue-900/40 active:scale-95 group"
                >
                  <Rocket className="w-4 h-4 group-hover:-translate-y-1 transition-transform" />
                  Deploy Now
                </button>
              </div>
            </div>

            {/* Bottom Accent */}
            <div className="h-1.5 w-full bg-gradient-to-r from-blue-600 via-emerald-500 to-blue-600 animate-gradient-x" />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
