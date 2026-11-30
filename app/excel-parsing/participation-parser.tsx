import { string } from "zod";



const schema = {
    name: {
        column: 'Jméno a příjmení účastníka',
        type: string
    },
    dob: {
        column: 'Datum narození účastníka (dd.mm.rrrr)',
        type: string
    },
    org: {
        column: 'Jaké školy je účastník žákem / studentem? Nebo v jakém oboru pracuje?',
        type: string,
    },
    phone: {
        column: 'Kontaktní telefon účastníka',
        type: string
    },
    email: {
        column: 'Kontaktní email účastníka',
        type: string
    },
    guardianName: {
        column: 'Jméno a příjmení zákonného zástupce',
        type: string
    },
    guardianPhone: {
        column: 'Kontaktní telefon zákonného zástupce',
        type: string
    },
    guardianEmail: {
        column: 'Kontaktní email zákonného zástupce',
        type: string
    }
}
