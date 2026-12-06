// supabase/functions/generate-receipt/index.ts
//
// Generates a Section 18A receipt (PDF) for one donation — only when the donor
// opted in. The donor PII required by SARS lives in donation_receipt_details;
// no row there means no consent, so the function returns 422 and no receipt.
// Caller-scoped client => RLS still decides who may read the data.
// Stateless. Deploy: supabase functions deploy generate-receipt

import { createClient } from 'npm:@supabase/supabase-js@^2';
import { PDFDocument, StandardFonts, rgb } from 'npm:pdf-lib@^1';

// --- MARRC registered details: replace with the real registered values. ---
const ORG_NAME = 'Msunduzi Association of Residents, Ratepayers and Civics';
const ORG_PBO_NUMBER = 'PBO-XXXXXXXXX';
const ORG_ADDRESS = 'Pietermaritzburg, KwaZulu-Natal, South Africa';
const ORG_SIGNATORY = 'Authorised MARRC signatory';

const DONOR_TYPE_LABEL: Record<string, string> = {
    natural_person: 'Natural person',
    company: 'Company',
    trust: 'Trust',
};

const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface DonationRow {
    id: string;
    donor_name: string;
    amount: number;
    method: string;
    campaign: string;
    created_at: string;
}

interface ReceiptDetails {
    receipt_number: string;
    donor_type: string;
    donor_id_number: string;
    donor_tax_ref: string | null;
    donor_email: string;
    donor_phone: string | null;
    donor_address: string;
}

function reply(body: Record<string, unknown>, status: number): Response {
    return Response.json(body, { status, headers: corsHeaders });
}

function formatRand(amount: number): string {
    const figures = amount.toLocaleString('en-ZA', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
    return `R ${figures}`;
}

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString('en-ZA', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });
}

function wrap(text: string, maxChars: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (candidate.length > maxChars) {
            lines.push(current);
            current = word;
        } else {
            current = candidate;
        }
    }
    if (current) lines.push(current);
    return lines;
}

function toBase64(bytes: Uint8Array): string {
    let binary = '';
    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }
    return btoa(binary);
}

// I got the code structure from pdf-lib - Create Document / Draw Text
// Link to website: https://pdf-lib.js.org/
// Author name: N/A
// Link to author profile: N/A
async function buildReceiptPdf(donation: DonationRow, details: ReceiptDetails): Promise<Uint8Array> {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
    const ink = rgb(0.06, 0.09, 0.16);
    const muted = rgb(0.29, 0.33, 0.4);
    const left = 56;
    let y = 790;

    function drawLine(text: string, size: number, useBold: boolean, color = ink): void {
        page.drawText(text, { x: left, y, size, font: useBold ? boldFont : font, color });
        y -= size + 10;
    }

    drawLine(ORG_NAME, 16, true);
    drawLine(`PBO reference: ${ORG_PBO_NUMBER}`, 10, false, muted);
    drawLine(ORG_ADDRESS, 10, false, muted);
    y -= 10;

    drawLine('Section 18A Donation Receipt', 14, true);
    drawLine(`Receipt number: ${details.receipt_number}`, 11, false);
    drawLine(`Date issued: ${formatDate(new Date().toISOString())}`, 11, false);
    y -= 10;

    drawLine('Donor', 11, true);
    drawLine(donation.donor_name, 11, false);
    drawLine(`Type: ${DONOR_TYPE_LABEL[details.donor_type] ?? details.donor_type}`, 11, false);
    drawLine(`ID / registration number: ${details.donor_id_number}`, 11, false);
    if (details.donor_tax_ref) {
        drawLine(`Income tax reference: ${details.donor_tax_ref}`, 11, false);
    }
    drawLine(`Email: ${details.donor_email}`, 11, false);
    if (details.donor_phone) {
        drawLine(`Contact number: ${details.donor_phone}`, 11, false);
    }
    for (const chunk of wrap(`Address: ${details.donor_address}`, 86)) {
        drawLine(chunk, 11, false);
    }
    y -= 10;

    drawLine('Donation', 11, true);
    drawLine(`Amount: ${formatRand(Number(donation.amount))}`, 11, false);
    drawLine(`Date of donation: ${formatDate(donation.created_at)}`, 11, false);
    drawLine(`Method: ${donation.method}`, 11, false);
    drawLine(`Campaign / purpose: ${donation.campaign}`, 11, false);
    drawLine('Nature of donation: cash', 11, false);
    y -= 16;

    const statement =
        'This receipt is issued in terms of section 18A(1)(a) of the Income Tax Act, 1962. ' +
        'The donation described above was received as a bona fide donation and will be used ' +
        'exclusively in carrying on approved public benefit activities.';
    for (const chunk of wrap(statement, 86)) {
        drawLine(chunk, 10, false, muted);
    }
    y -= 30;

    drawLine('__________________________', 11, false);
    drawLine(ORG_SIGNATORY, 10, false, muted);

    return doc.save();
}

async function readDonationId(req: Request): Promise<string | null> {
    try {
        const body = (await req.json()) as { donation_id?: unknown };
        return typeof body.donation_id === 'string' && body.donation_id.length > 0
            ? body.donation_id
            : null;
    } catch {
        return null;
    }
}

// I got the code structure from Supabase Docs - CORS support for Invoking from the browser
// Link to website: https://supabase.com/docs/guides/functions/cors
// Author name: N/A
// Link to author profile: N/A
// I got the code structure from Supabase Docs - Auth: createClient with a caller Authorization header
// Link to website: https://supabase.com/docs/reference/javascript/initializing
// Author name: N/A
// Link to author profile: N/A
export default {
    fetch: async (req: Request): Promise<Response> => {
        if (req.method === 'OPTIONS') {
            return Response.json({ ok: true }, { headers: corsHeaders });
        }
        if (req.method !== 'POST') {
            return reply({ error: 'Method not allowed' }, 405);
        }

        const authHeader = req.headers.get('Authorization');
        if (!authHeader) {
            return reply({ error: 'Missing Authorization header' }, 401);
        }

        const donationId = await readDonationId(req);
        if (!donationId) {
            return reply({ error: 'donation_id is required' }, 400);
        }

        const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
        const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
        const asCaller = createClient(supabaseUrl, anonKey, {
            global: { headers: { Authorization: authHeader } },
        });

        const donation = await asCaller
            .from('donations')
            .select('id, donor_name, amount, method, campaign, created_at')
            .eq('id', donationId)
            .maybeSingle();

        if (donation.error) {
            return reply({ error: donation.error.message }, 400);
        }
        if (!donation.data) {
            return reply({ error: 'Donation not found' }, 404);
        }

        const details = await asCaller
            .from('donation_receipt_details')
            .select('receipt_number, donor_type, donor_id_number, donor_tax_ref, donor_email, donor_phone, donor_address')
            .eq('donation_id', donationId)
            .maybeSingle();

        if (details.error) {
            return reply({ error: details.error.message }, 400);
        }
        if (!details.data) {
            return reply({ error: 'No Section 18A certificate was requested for this donation' }, 422);
        }

        const row = details.data as ReceiptDetails;
        const pdfBytes = await buildReceiptPdf(donation.data as DonationRow, row);

        return reply(
            {
                donation_id: donationId,
                receipt_number: row.receipt_number,
                filename: `${row.receipt_number}.pdf`,
                pdf_base64: toBase64(pdfBytes),
            },
            200,
        );
    },
};