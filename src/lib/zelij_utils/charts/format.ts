export function formatNumber(value, format) {
    if (!format || typeof value !== 'number') return value;

    const { type, currency, decimals } = format;
    const fixed = { minimumFractionDigits: decimals ?? 2, maximumFractionDigits: decimals ?? 2 };

    switch (type) {
        case 'currency':
            return `${new Intl.NumberFormat(undefined, fixed).format(value)} ${currency ?? ''}`;
        case 'integer':
            return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(value);
        case 'decimals':
            return new Intl.NumberFormat(undefined, fixed).format(value);
        default:
            return value;
    }
}
