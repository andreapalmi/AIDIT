import { useSyncExternalStore } from 'react';

let bandiReviewImmersive = false;

/*
 * Diventa true soltanto quando il layer
 * dell'intro video è realmente scomparso.
 *
 * La review dei nuovi bandi può quindi aspettare
 * questo momento prima di far partire la sua animazione.
 */
let aiditIntroFinished = false;

/*
 * Durante l'ultimo passaggio della registrazione teniamo
 * temporaneamente valida la schermata /access anche dopo
 * che Firebase ha creato l'organizzazione.
 *
 * Serve a mostrare il vero stop intermedio:
 *
 *   Configurazione completata
 *   → Continua
 *   → app / eventuali nuovi bandi
 *
 * Senza questo flag il layout vedrebbe subito
 * organizationId e rimuoverebbe /access prima che
 * l'utente possa vedere la schermata di completamento.
 */
let aiditSetupCompletionPending = false;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

function emit() {
    listeners.forEach((listener) => {
        listener();
    });
}

export function setBandiReviewImmersive(
    value: boolean,
) {
    if (
        bandiReviewImmersive ===
        value
    ) {
        return;
    }

    bandiReviewImmersive =
        value;

    emit();
}

export function useBandiReviewImmersive() {
    return useSyncExternalStore(
        subscribe,
        () =>
            bandiReviewImmersive,
        () =>
            false,
    );
}

export function setAiditIntroFinished(
    value: boolean,
) {
    if (
        aiditIntroFinished ===
        value
    ) {
        return;
    }

    aiditIntroFinished =
        value;

    emit();
}

export function useAiditIntroFinished() {
    return useSyncExternalStore(
        subscribe,
        () =>
            aiditIntroFinished,
        () =>
            false,
    );
}

export function setAiditSetupCompletionPending(
    value: boolean,
) {
    if (
        aiditSetupCompletionPending ===
        value
    ) {
        return;
    }

    aiditSetupCompletionPending =
        value;

    emit();
}

export function useAiditSetupCompletionPending() {
    return useSyncExternalStore(
        subscribe,
        () =>
            aiditSetupCompletionPending,
        () =>
            false,
    );
}