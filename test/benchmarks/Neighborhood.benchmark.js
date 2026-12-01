/**
 * @author Mugen87
 *
 * Run benchmark via: node test/benchmarks/Neighborhood.benchmark.js
 *
 * This benchmark measures how long 10 entity manager updates take for 400
 * entities that are arranged on a 20x20 grid (spacing 1.5, neighborhood
 * radius 2). It first uses the default O(n²) neighborhood lookup and then
 * the O(n) lookup of a SpatialHashGrid. Both lookups must produce the exact
 * same neighbor lists.
 */

const YUKA = require( '../../build/yuka.js' );

const EntityManager = YUKA.EntityManager;
const GameEntity = YUKA.GameEntity;
const SpatialHashGrid = YUKA.SpatialHashGrid;

const ENTITY_COUNT = 400;
const GRID_SIZE = 20;
const SPACING = 1.5;
const RADIUS = 2;
const UPDATES = 10;
const RUNS = 5;
const WARMUP_RUNS = 3;

// game setup

function createEntityManager( spatialIndex ) {

	const entityManager = new EntityManager();
	entityManager.spatialIndex = spatialIndex;

	for ( let i = 0; i < ENTITY_COUNT; i ++ ) {

		const entity = new GameEntity();

		entity.position.x = ( i % GRID_SIZE ) * SPACING;
		entity.position.z = Math.floor( i / GRID_SIZE ) * SPACING;
		entity.updateNeighborhood = true;
		entity.neighborhoodRadius = RADIUS;

		entityManager.add( entity );

	}

	return entityManager;

}

function runUpdates( entityManager ) {

	for ( let i = 0; i < UPDATES; i ++ ) {

		entityManager.update( 0 );

	}

}

function measure( entityManager ) {

	const durations = new Array();

	// warm-up runs so the JIT compiler has optimized the hot code paths before
	// any duration is recorded

	for ( let i = 0; i < WARMUP_RUNS; i ++ ) {

		runUpdates( entityManager );

	}

	for ( let i = 0; i < RUNS; i ++ ) {

		const start = performance.now();

		runUpdates( entityManager );

		durations.push( performance.now() - start );

	}

	durations.sort( ( a, b ) => a - b );

	return durations[ Math.floor( durations.length / 2 ) ];

}

// verify both lookups produce the exact same neighbors (compared by grid
// index since the two managers own distinct entity instances)

function neighborIndices( entityManager ) {

	return entityManager.entities.map( ( entity ) => {

		return entity.neighbors
			.map( ( neighbor ) => entityManager.entities.indexOf( neighbor ) )
			.sort( ( a, b ) => a - b );

	} );

}

// default O(n²) lookup (no spatial index)

const bruteForceManager = createEntityManager( null );

// O(n) lookup with a spatial hash grid

const gridManager = createEntityManager( new SpatialHashGrid( SPACING ) );

// The spatial index assigns entities to partitions during the update, so one
// warm-up update is required before neighborhood queries can use it.

bruteForceManager.update( 0 );
gridManager.update( 0 );

// verify both lookups produce the exact same neighbors

runUpdates( bruteForceManager );
runUpdates( gridManager );

const bruteForceNeighbors = neighborIndices( bruteForceManager );
const gridNeighbors = neighborIndices( gridManager );

if ( JSON.stringify( bruteForceNeighbors ) !== JSON.stringify( gridNeighbors ) ) {

	throw new Error( 'Neighborhood lookups produced different neighbor lists.' );

}

// sanity checks for the grid described in the requirements

const originEntity = bruteForceManager.entities[ 0 ];

if ( originEntity.position.x !== 0 || originEntity.position.z !== 0 ) {

	throw new Error( 'The first entity is not located at the origin.' );

}

if ( originEntity.neighbors.length !== 2 ) {

	throw new Error( 'The entity at the origin does not have exactly two neighbors.' );

}

const maxNeighbors = Math.max( ...bruteForceManager.entities.map( ( entity ) => entity.neighbors.length ) );

if ( maxNeighbors !== 4 ) {

	throw new Error( 'The maximum amount of neighbors is not four.' );

}

// benchmark both approaches in the same process, brute force first

const bruteForceDuration = measure( bruteForceManager );
const gridDuration = measure( gridManager );

console.log( 'entities: ' + ENTITY_COUNT + ', updates: ' + UPDATES + ', runs: ' + RUNS + ' (median)' );
console.log( 'O(n²) neighborhood lookup: ' + bruteForceDuration.toFixed( 2 ) + ' ms' );
console.log( 'O(n) neighborhood lookup: ' + gridDuration.toFixed( 2 ) + ' ms' );
console.log( 'speedup: ' + ( bruteForceDuration / gridDuration ).toFixed( 2 ) + 'x' );

if ( gridDuration >= bruteForceDuration / 2 ) {

	throw new Error( 'The spatial hash grid lookup is not faster than 50% of the brute force lookup.' );

}
