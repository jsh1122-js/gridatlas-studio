/* Capacity of a proposed site connection. The public grid ends at the chosen source labels. */
(() => {
  'use strict';

  const lanes = ['A', 'B'];
  const positive = value => Number.isFinite(value) && value > 0;
  const maxMW = 1e9;
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;

  function defaults(context = {}) {
    const loadMW = positive(context.loadMW) && context.loadMW <= maxMW ? context.loadMW : 40;
    return {loadMW, circuitMW:60, powerFactor:0.95, terminalA:loadMW, terminalB:loadMW, assumeIndependent:false};
  }

  function circuitPath(source, index) {
    if (!source || !Number.isInteger(index) || index < 1 || index > source.circuits) return null;
    return index <= source.aCircuits ? 'A' : 'B';
  }

  function transformerPath(index) {
    if (!Number.isSafeInteger(index) || index <= 0) return null;
    return index % 2 === 1 ? 'A' : 'B';
  }

  function assignSources(links) {
    const sources = links.filter(link => count(link.circuits) > 0).map(link => ({
      id:link.id, name:link.name || '未命名公网站', circuits:link.circuits, distanceKm:link.distanceKm,
      voltageStatus:link.voltageStatus, aCircuits:0, bCircuits:0
    }));
    if (sources.length === 1) {
      const source = sources[0];
      source.aCircuits = Math.ceil(source.circuits / 2);
      source.bCircuits = source.circuits - source.aCircuits;
    } else {
      // Keep all feeders of one source together where there is another source to supply the other lane.
      // Larger groups are assigned first. Ties retain the order of the saved plan description.
      let allocatedA = 0, allocatedB = 0;
      for (const source of [...sources].sort((left,right) => right.circuits - left.circuits)) {
        if (allocatedA <= allocatedB) {
          source.aCircuits = source.circuits;
          allocatedA += source.circuits;
        } else {
          source.bCircuits = source.circuits;
          allocatedB += source.circuits;
        }
      }
    }
    return sources;
  }

  function validFault(sources, units, fault) {
    if (!fault || !Number.isSafeInteger(fault.index) || fault.index < 1) return null;
    if (fault.kind === 'transformer' && fault.index <= units) return {kind:'transformer', index:fault.index};
    if (fault.kind === 'circuit' && sources.some(row => row.id === fault.sourceId && fault.index <= row.circuits)) {
      return {kind:'circuit', sourceId:fault.sourceId, index:fault.index};
    }
    // Removing or editing an input in the plan may invalidate the temporary exercise selection.
    return null;
  }

  function laneCapacity(lane, sources, station, settings, fault) {
    let circuits = 0, liveCircuits = 0, firstCircuit = null;
    for (const source of sources) {
      const total = lane === 'A' ? source.aCircuits : source.bCircuits;
      if (!total) continue;
      const first = lane === 'A' ? 1 : source.aCircuits + 1;
      const lost = fault?.kind === 'circuit' && fault.sourceId === source.id && circuitPath(source, fault.index) === lane;
      const available = total - Number(lost);
      circuits += total;
      liveCircuits += available;
      if (!firstCircuit && available > 0) {
        const index = lost && fault.index === first ? first + 1 : first;
        firstCircuit = {kind:'circuit', sourceId:source.id, index};
      }
    }
    const transformers = lane === 'A' ? Math.ceil(station.units/2) : Math.floor(station.units/2);
    const lostUnit = fault?.kind === 'transformer' && transformerPath(fault.index) === lane;
    const liveTransformers = transformers - Number(lostUnit);
    const firstUnit = lane === 'A' ? 1 : 2;
    const firstTransformer = liveTransformers > 0 ?
      {kind:'transformer',index:lostUnit && fault.index === firstUnit ? firstUnit+2 : firstUnit} : null;
    const unitMW = station.unitMVA * settings.powerFactor;
    const lineMW = liveCircuits * settings.circuitMW;
    const transformerMW = liveTransformers * unitMW;
    const terminalMW = lane === 'A' ? settings.terminalA : settings.terminalB;
    return {
      circuits, liveCircuits, transformers, liveTransformers, firstCircuit, firstTransformer, lineMW, transformerMW, terminalMW,
      capacityMW:Math.min(lineMW, transformerMW, terminalMW),
      normalMW:Math.min(circuits * settings.circuitMW, transformers * unitMW, terminalMW),
      servedMW:0
    };
  }

  function planningVerdict(sources, normalCapacityOK, assumeIndependent) {
    if (!sources.length) return {code:'empty',title:'尚未配置拟建回路',detail:'在区域电网中为项目选站并保存拟接回数。'};
    if (!normalCapacityOK) return {code:'capacity',title:'不满足 2N 容量条件',detail:'在设备齐全的工况下，至少一路单独可带的持续负荷仍低于 N。每一路要分别核对进线、主变和机房末端。'};
    if (sources.length === 1) return {code:'shared',title:'两路同站引出，整链独立性待核',detail:'两路的规划容量均达到 N。所选公网站相同，现有方案未提供独立上游供电链的依据，不能据此认定端到端 2N。'};
    if (!assumeIndependent) return {code:'unverified',title:'容量达到 2N，链路独立性待核',detail:'从不同站引入可以分别形成 A、B 路。实际上游电源、中间配电和末端双输入是否相互独立，还需项目资料确认。'};
    return {code:'assumed',title:'在给定独立性假设下满足 2N',detail:'本教学工况假定两路从源端到末端相互独立、均可持续带 N、负荷可由任一路承接。结论只适用于该假设与负荷边界。'};
  }

  function evaluate(context = {}, overrides = {}, proposedFault = null) {
    const settings = {...defaults(context), ...overrides};
    if (!positive(settings.loadMW) || settings.loadMW > maxMW || !positive(settings.powerFactor) || settings.powerFactor > 1 ||
        ![settings.circuitMW, settings.terminalA, settings.terminalB].every(value => Number.isFinite(value) && value >= 0 && value <= maxMW)) {
      throw new RangeError('负荷须大于零，持续容量须非负，MW 输入最大为 10 亿；功率因数须大于零且不超过 1。');
    }
    const spec = context.station || {};
    const station = {units:count(spec.units), unitMVA:positive(spec.unitMVA) ? spec.unitMVA : 0, highKV:spec.highKV, lowKV:spec.lowKV};
    const sources = assignSources(context.links || []);
    const fault = validFault(sources, station.units, proposedFault);
    const paths = Object.fromEntries(lanes.map(lane => [lane, laneCapacity(lane, sources, station, settings, fault)]));
    const capacityMW = paths.A.capacityMW + paths.B.capacityMW;
    const loadMW = settings.loadMW, servedMW = Math.min(loadMW, capacityMW);
    // The load is dual-fed, freely transferable and divisible within the teaching boundary.
    paths.A.servedMW = capacityMW > 0 ? servedMW * (paths.A.capacityMW / capacityMW) : 0;
    paths.B.servedMW = servedMW - paths.A.servedMW;
    const coversN = value => value >= loadMW - 8 * Number.EPSILON * loadMW;
    const shortfallMW = coversN(servedMW) ? 0 : loadMW - servedMW;
    const normalCapacityOK = lanes.every(lane => coversN(paths[lane].normalMW));
    return {
      siteLabel:context.siteLabel || '', sources, station, paths, loadMW, capacityMW, servedMW, shortfallMW, fault,
      currentHasNOnBoth:lanes.every(lane => coversN(paths[lane].capacityMW)),
      verdict:planningVerdict(sources, normalCapacityOK, settings.assumeIndependent === true)
    };
  }

  window.GridPlanEngine = Object.freeze({defaults, evaluate, circuitPath, transformerPath});
})();
