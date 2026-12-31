import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

interface QuestionCardProps {
  question: string;
  options: string[];
  onSelect: (index: number) => void;
  selectedOption: number | null;
  correctOption: number;
  showResult: boolean;
}

export function QuestionCard({ 
  question, 
  options, 
  onSelect, 
  selectedOption, 
  correctOption, 
  showResult 
}: QuestionCardProps) {
  
  return (
    <div className="w-full max-w-5xl mx-auto space-y-8">
      {/* Question Box */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        key={question} // Re-animate on new question
        className="millionaire-box p-8 md:p-12 text-2xl md:text-3xl font-bold rounded-lg min-h-[160px] shadow-[0_0_50px_rgba(0,0,0,0.5)]"
      >
        <span className="text-glow leading-relaxed">{question}</span>
      </motion.div>

      {/* Options Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
        {options.map((option, index) => {
          let stateClass = "border-white/20 hover:border-primary hover:bg-primary/20 hover:text-primary-foreground";
          
          if (showResult) {
            if (index === correctOption) {
              stateClass = "bg-green-600 border-green-400 text-white shadow-[0_0_30px_rgba(34,197,94,0.5)] scale-[1.02]";
            } else if (index === selectedOption) {
              stateClass = "bg-red-600 border-red-400 text-white opacity-80";
            } else {
              stateClass = "opacity-40 border-transparent";
            }
          } else if (selectedOption === index) {
            stateClass = "bg-primary border-primary text-primary-foreground shadow-[0_0_30px_rgba(253,185,49,0.5)]";
          }

          return (
            <motion.button
              key={index}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => !showResult && onSelect(index)}
              disabled={showResult}
              className={cn(
                "hexagon-btn relative py-6 px-10 text-xl font-semibold transition-all duration-300",
                "bg-black/60 border-2 backdrop-blur-sm text-right flex items-center gap-4",
                stateClass
              )}
            >
              <span className="text-primary font-mono text-2xl font-bold opacity-70">
                {String.fromCharCode(65 + index)}. 
              </span>
              <span className="flex-1 text-2xl">{option}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
