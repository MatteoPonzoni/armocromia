// Domande "Prima di cominciare": si va avanti solo quando hanno tutte una risposta (Sì o No).

export const allAnswered = (answers) => Object.values(answers).every((v) => v === true || v === false);
