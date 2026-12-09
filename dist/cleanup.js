import { logger } from "./logger.js";
export function startCleanup(storage) {
    const run = async () => {
        try {
            const expired = await storage.listExpired(new Date());
            for (const session of expired) {
                try {
                    await storage.deletePdf(session);
                }
                catch (err) {
                    logger.warn({ err, folio: session.folio }, "No se pudo borrar PDF");
                }
                try {
                    await storage.deleteSession(session);
                }
                catch (err) {
                    logger.warn({ err, folio: session.folio }, "No se pudo borrar JSON");
                }
            }
            if (expired.length)
                logger.info({ count: expired.length }, "Purga 24h ejecutada");
        }
        catch (err) {
            logger.error({ err }, "Error al limpiar sesiones expiradas");
        }
    };
    void run();
    setInterval(() => void run(), 60 * 60 * 1000);
}
