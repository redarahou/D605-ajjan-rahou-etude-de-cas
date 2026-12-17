import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Enveloppe un handler async pour transmettre les erreurs à Express. */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res, next).catch(next);
  };

/** BigInt (id du journal) -> string pour la sérialisation JSON. */
export function jsonSafe<T>(data: T): T {
  return JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)));
}

export function gestionErreurs(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ message: err.message });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ message: 'Données invalides.', details: err.flatten() });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({ message: 'Cet enregistrement existe déjà.' });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({ message: 'Enregistrement introuvable.' });
      return;
    }
  }
  // Exceptions levées par les triggers et fonctions PostgreSQL (raise exception) : message métier
  if (err instanceof Prisma.PrismaClientUnknownRequestError || err instanceof Prisma.PrismaClientKnownRequestError) {
    const texte = err.message;
    const m = /ERROR: ([^\n`"]+)/.exec(texte) ?? /message: "([^"]+)"/.exec(texte) ?? /Message: `([^`]+)`/.exec(texte);
    if (m && (texte.includes('P0001') || texte.includes('ERROR:') || texte.includes('Message:'))) {
      res.status(422).json({ message: m[1].replace(/^ERROR: /, '') });
      return;
    }
  }
  console.error(err);
  res.status(500).json({ message: 'Erreur interne du serveur.' });
}
