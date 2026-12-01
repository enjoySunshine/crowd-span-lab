/**
 * @author Mugen87
 */

const expect = require( 'chai' ).expect;
const YUKA = require( '../../../build/yuka.js' );

const SpatialHashGrid = YUKA.SpatialHashGrid;
const GameEntity = YUKA.GameEntity;
const EntityManager = YUKA.EntityManager;
const Vector3 = YUKA.Vector3;

const cellSize = 2;

describe( 'SpatialHashGrid', function () {

	describe( '#constructor()', function () {

		it( 'should create a spatial index with default values', function () {

			const spatialIndex = new SpatialHashGrid();

			expect( spatialIndex.cellSize ).to.equal( 1 );
			expect( spatialIndex.cells ).to.be.an( 'map' ).that.is.empty;

		} );

		it( 'should create a spatial index with the given cell size', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			expect( spatialIndex.cellSize ).to.equal( cellSize );

		} );

	} );

	describe( '#getCellCoordinates()', function () {

		it( 'should return the cell coordinates for the given position', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );
			const result = { x: 0, y: 0, z: 0 };

			spatialIndex.getCellCoordinates( new Vector3( 0, 0, 0 ), result );
			expect( result ).to.deep.equal( { x: 0, y: 0, z: 0 } );

			spatialIndex.getCellCoordinates( new Vector3( 1.9, 1.9, 1.9 ), result );
			expect( result ).to.deep.equal( { x: 0, y: 0, z: 0 } );

			spatialIndex.getCellCoordinates( new Vector3( 2, 2, 2 ), result );
			expect( result ).to.deep.equal( { x: 1, y: 1, z: 1 } );

			spatialIndex.getCellCoordinates( new Vector3( - 0.1, - 0.1, - 0.1 ), result );
			expect( result ).to.deep.equal( { x: - 1, y: - 1, z: - 1 } );

		} );

	} );

	describe( '#getKey()', function () {

		it( 'should return a unique key for distinct cell coordinates', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );
			const keys = new Set();

			for ( let x = - 10; x <= 10; x ++ ) {

				for ( let y = - 10; y <= 10; y ++ ) {

					for ( let z = - 10; z <= 10; z ++ ) {

						keys.add( spatialIndex.getKey( x, y, z ) );

					}

				}

			}

			expect( keys.size ).to.equal( 21 * 21 * 21 );

		} );

		it( 'should always return an unsigned integer key', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			expect( spatialIndex.getKey( - 500, - 500, - 500 ) ).to.be.at.least( 0 );

		} );

	} );

	describe( '#getKeyForPosition()', function () {

		it( 'should return the cell key for the given position', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const position1 = new Vector3( 0, 0, 0 );
			const position2 = new Vector3( 1.9, 0, 0 );
			const position3 = new Vector3( 2, 0, 0 );

			expect( spatialIndex.getKeyForPosition( position1 ) ).to.equal( spatialIndex.getKey( 0, 0, 0 ) );
			expect( spatialIndex.getKeyForPosition( position2 ) ).to.equal( spatialIndex.getKey( 0, 0, 0 ) );
			expect( spatialIndex.getKeyForPosition( position3 ) ).to.equal( spatialIndex.getKey( 1, 0, 0 ) );

		} );

	} );

	describe( '#addEntityToPartition()', function () {

		it( 'should add the given entity to the partition defined by the given key', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity = new GameEntity();
			const key = spatialIndex.getKey( 1, 0, 0 );
			spatialIndex.addEntityToPartition( entity, key );

			expect( spatialIndex.cells.get( key ) ).to.include( entity );

		} );

		it( 'should determine the key from the entity position when no key is given', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity = new GameEntity();
			entity.position.set( 3, 0, 0 );
			spatialIndex.addEntityToPartition( entity );

			const key = spatialIndex.getKey( 1, 0, 0 );

			expect( spatialIndex.cells.get( key ) ).to.include( entity );

		} );

	} );

	describe( '#removeEntityFromPartition()', function () {

		it( 'should remove the given entity from the partition defined by the given key', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity = new GameEntity();
			const key = spatialIndex.getKey( 1, 0, 0 );
			spatialIndex.addEntityToPartition( entity, key );
			spatialIndex.removeEntityFromPartition( entity, key );

			expect( spatialIndex.cells.has( key ) ).to.be.false;

		} );

		it( 'should keep the cell when it still contains other entities', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity1 = new GameEntity();
			const entity2 = new GameEntity();
			const key = spatialIndex.getKey( 1, 0, 0 );
			spatialIndex.addEntityToPartition( entity1, key );
			spatialIndex.addEntityToPartition( entity2, key );
			spatialIndex.removeEntityFromPartition( entity1, key );

			expect( spatialIndex.cells.get( key ) ).to.not.include( entity1 );
			expect( spatialIndex.cells.get( key ) ).to.include( entity2 );

		} );

	} );

	describe( '#updateEntity()', function () {

		it( 'should update the given entity by assigning the correct partition', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity = new GameEntity();
			let currentIndex;

			entity.position.set( 0, 0, 0 );
			currentIndex = spatialIndex.updateEntity( entity );
			expect( currentIndex ).to.equal( spatialIndex.getKey( 0, 0, 0 ) );

			entity.position.set( 2, 0, 0 );
			currentIndex = spatialIndex.updateEntity( entity, currentIndex );
			expect( currentIndex ).to.equal( spatialIndex.getKey( 1, 0, 0 ) );

			expect( spatialIndex.cells.has( spatialIndex.getKey( 0, 0, 0 ) ) ).to.be.false;
			expect( spatialIndex.cells.get( spatialIndex.getKey( 1, 0, 0 ) ) ).to.include( entity );

		} );

		it( 'should not change the partition when the entity stays in the same cell', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity = new GameEntity();
			entity.position.set( 0, 0, 0 );

			const currentIndex = spatialIndex.updateEntity( entity );
			spatialIndex.updateEntity( entity, currentIndex );

			expect( spatialIndex.cells.get( currentIndex ) ).to.have.lengthOf( 1 );

		} );

	} );

	describe( '#query()', function () {

		it( 'should perform a query based on the given parameters and store the result in the given array', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity1 = new GameEntity();
			const entity2 = new GameEntity();
			const entity3 = new GameEntity();
			const entity4 = new GameEntity();

			const result = [];
			const radius = 1;

			entity1.position.set( 0, 0, 0 );
			entity2.position.set( 0, 0, 0.5 );
			entity3.position.set( 0, 0, 1 );
			entity4.position.set( 0, 0, 3 );

			spatialIndex.updateEntity( entity1 );
			spatialIndex.updateEntity( entity2 );
			spatialIndex.updateEntity( entity3 );
			spatialIndex.updateEntity( entity4 );

			spatialIndex.query( entity1.position, radius, result );

			expect( result ).to.include( entity1 );
			expect( result ).to.include( entity2 );
			expect( result ).to.include( entity3 );
			expect( result ).to.not.include( entity4 );

		} );

		it( 'should find entities in cells with negative coordinates', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity = new GameEntity();
			entity.position.set( - 3, 0, 0 );
			spatialIndex.updateEntity( entity );

			const result = [];
			spatialIndex.query( new Vector3( - 3, 0, 0 ), 1, result );

			expect( result ).to.include( entity );

		} );

		it( 'should return every candidate exactly once', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entities = new Array();

			for ( let i = 0; i < 100; i ++ ) {

				const entity = new GameEntity();
				entity.position.set( ( i % 10 ) * cellSize, 0, Math.floor( i / 10 ) * cellSize );
				spatialIndex.updateEntity( entity );
				entities.push( entity );

			}

			const result = [];
			spatialIndex.query( new Vector3( 10, 0, 10 ), 5, result );

			expect( result.length ).to.equal( new Set( result ).size );

		} );

	} );

	describe( 'integration with EntityManager', function () {

		it( 'should produce the same neighbors as the default O(n²) lookup', function () {

			const count = 400;
			const gridSize = 20;
			const spacing = 1.5;
			const radius = 2;

			const bruteForceManager = new EntityManager();
			const gridManager = new EntityManager();
			gridManager.spatialIndex = new SpatialHashGrid( spacing );

			for ( let i = 0; i < count; i ++ ) {

				const entity1 = new GameEntity();
				const entity2 = new GameEntity();

				entity1.position.set( ( i % gridSize ) * spacing, 0, Math.floor( i / gridSize ) * spacing );
				entity2.position.copy( entity1.position );

				entity1.updateNeighborhood = true;
				entity2.updateNeighborhood = true;
				entity1.neighborhoodRadius = radius;
				entity2.neighborhoodRadius = radius;

				bruteForceManager.add( entity1 );
				gridManager.add( entity2 );

			}

			// warm-up so the spatial index has valid partition assignments

			bruteForceManager.update( 0 );
			gridManager.update( 0 );

			// run several updates and compare the neighbor lists each time

			for ( let update = 0; update < 5; update ++ ) {

				bruteForceManager.update( 0 );
				gridManager.update( 0 );

				for ( let i = 0; i < count; i ++ ) {

					const bruteForceNeighbors = bruteForceManager.entities[ i ].neighbors
						.map( ( neighbor ) => bruteForceManager.entities.indexOf( neighbor ) )
						.sort( ( a, b ) => a - b );

					const gridNeighbors = gridManager.entities[ i ].neighbors
						.map( ( neighbor ) => gridManager.entities.indexOf( neighbor ) )
						.sort( ( a, b ) => a - b );

					expect( gridNeighbors ).to.deep.equal( bruteForceNeighbors );

				}

			}

		} );

		it( 'should not accumulate duplicate entries when a cell has key zero', function () {

			const gridManager = new EntityManager();
			gridManager.spatialIndex = new SpatialHashGrid( 1 );

			const entity = new GameEntity();
			entity.updateNeighborhood = true;
			gridManager.add( entity );

			for ( let i = 0; i < 3; i ++ ) {

				gridManager.update( 0 );

			}

			const cell = gridManager.spatialIndex.cells.get( 0 );

			expect( cell ).to.have.lengthOf( 1 );
			expect( cell[ 0 ] ).to.equal( entity );

		} );

	} );

	describe( '#makeEmpty()', function () {

		it( 'should remove all entries from the cells', function () {

			const spatialIndex = new SpatialHashGrid( cellSize );

			const entity1 = new GameEntity();
			const entity2 = new GameEntity();

			spatialIndex.addEntityToPartition( entity1, spatialIndex.getKey( 0, 0, 0 ) );
			spatialIndex.addEntityToPartition( entity2, spatialIndex.getKey( 1, 0, 0 ) );

			spatialIndex.makeEmpty();

			expect( spatialIndex.cells ).to.be.empty;

		} );

	} );

	describe( '#toJSON()', function () {

		it( 'should serialize this instance to a JSON object', function () {

			const entity = new GameEntity();
			entity._uuid = '4C06581E-448A-4557-835E-7A9D2CE20D30';

			const spatialIndex = new SpatialHashGrid( cellSize );
			spatialIndex.addEntityToPartition( entity, spatialIndex.getKey( 1, 0, 0 ) );

			const json = spatialIndex.toJSON();

			expect( json.type ).to.equal( 'SpatialHashGrid' );
			expect( json.cellSize ).to.equal( cellSize );
			expect( json.cells ).to.have.lengthOf( 1 );
			expect( json.cells[ 0 ].entries ).to.deep.equal( [ entity.uuid ] );

		} );

	} );

	describe( '#fromJSON()', function () {

		it( 'should deserialize this instance from the given JSON object', function () {

			const entity = new GameEntity();
			entity._uuid = '4C06581E-448A-4557-835E-7A9D2CE20D30';

			const spatialIndex = new SpatialHashGrid( cellSize );
			spatialIndex.addEntityToPartition( entity, spatialIndex.getKey( 1, 0, 0 ) );

			const spatialIndex2 = new SpatialHashGrid().fromJSON( spatialIndex.toJSON() );

			const map = new Map();
			map.set( entity.uuid, entity );
			spatialIndex2.resolveReferences( map );

			expect( spatialIndex2.cellSize ).to.equal( spatialIndex.cellSize );
			expect( spatialIndex2.cells.size ).to.equal( spatialIndex.cells.size );
			expect( [ ...spatialIndex2.cells.values() ][ 0 ] ).to.deep.equal( [ entity ] );

		} );

	} );

} );
