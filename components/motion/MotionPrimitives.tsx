"use client";

import { AnimatePresence, motion, type Variants } from "framer-motion";
import type { ReactNode } from "react";

const easeOut = [0.16, 1, 0.3, 1] as const;
const easeIn = [0.7, 0, 0.84, 0] as const;

export const routeVariants: Variants = {
  initial: { opacity: 1, y: 6 },
  enter: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: easeOut },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.15, ease: easeIn },
  },
};

export const staggerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.02,
      staggerChildren: 0.055,
    },
  },
};

export const itemVariants: Variants = {
  hidden: { opacity: 1, y: 7 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.2, ease: easeOut },
  },
};

export const rowVariants: Variants = {
  initial: { opacity: 1, y: 4 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.18, ease: easeOut },
  },
  exit: {
    opacity: 0,
    y: -3,
    transition: { duration: 0.12, ease: easeIn },
  },
};

export function ContentTransition({
  isLoading,
  loading,
  children,
}: {
  isLoading: boolean;
  loading: ReactNode;
  children: ReactNode;
}) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {isLoading ? (
        <motion.div
          key="loading"
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.14, ease: easeIn } }}
        >
          {loading}
        </motion.div>
      ) : (
        <motion.div
          key="content"
          initial={{ y: 4 }}
          animate={{ y: 0 }}
          transition={{ duration: 0.2, ease: easeOut }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
