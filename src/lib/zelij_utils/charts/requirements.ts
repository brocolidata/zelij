export function checkMetricIsDefined(metricConfiguration) {
    return (
        !!metricConfiguration &&
        metricConfiguration.main?.column !== "" &&
        metricConfiguration.main?.aggregation !== ""
    );
}

export function checkPivotTableQueryRequirements(baseRequirementsMet, dimensionConfiguration) {
    return !!(
        baseRequirementsMet &&
        dimensionConfiguration?.main &&
        dimensionConfiguration?.secondary
    );
}

export function checkGroupedAggregationQueryRequirements(baseRequirementsMet, dimensionConfiguration, _metricConfiguration?) {
    // baseRequirementsMet means the main metric is defined, so secondary metrics don't change the outcome
    if (!baseRequirementsMet) return false;
    return !!dimensionConfiguration?.main && !dimensionConfiguration?.secondary;
}

export function checkSimpleAggregationQueryRequirements(baseRequirementsMet, dimensionConfiguration) {
    if (!baseRequirementsMet) return false;
    return !dimensionConfiguration?.main && !dimensionConfiguration?.secondary;
}
