/**
* This class is used to implement a spatial index based on a hash map.
* The 3D space is divided up into an infinite, uniform grid of cubic cells.
* Only non-empty cells are stored in a hash map which keeps the memory
* footprint low. In contrast to {@link CellSpacePartitioning}, a range query
* only inspects the cells that actually overlap the query region instead of
* iterating over all existing cells. This reduces the runtime of a
* neighborhood update from O(n²) to roughly O(n) for uniformly distributed
* entities.
*
* @author Mugen87
*/
class SpatialHashGrid {

	/**
	* Constructs a new spatial index with the given cell size.
	*
	* @param {Number} [cellSize=1] - The edge length of a single cubic cell.
	*/
	constructor( cellSize = 1 ) {

		/**
		* The edge length of a single cubic cell.
		* @type {Number}
		* @default 1
		*/
		this.cellSize = cellSize;

		/**
		* A map which stores the entries of non-empty cells under their cell keys.
		* @type {Map<Number,Array<Any>>}
		*/
		this.cells = new Map();

	}

	/**
	* Computes the cell coordinates of the given position vector.
	*
	* @param {Vector3} position - The given position.
	* @param {Object} result - The result object storing the cell coordinates.
	* @return {Object} The result object.
	*/
	getCellCoordinates( position, result ) {

		result.x = Math.floor( position.x / this.cellSize );
		result.y = Math.floor( position.y / this.cellSize );
		result.z = Math.floor( position.z / this.cellSize );

		return result;

	}

	/**
	* Computes the unique key for the given cell coordinates. Each coordinate
	* is encoded into 10 bits which makes the key unique for cell coordinates
	* between -512 and 511. The result is converted to an unsigned 32-bit
	* integer since bitwise operations in JavaScript produce signed values.
	*
	* @param {Number} x - The x coordinate of the cell.
	* @param {Number} y - The y coordinate of the cell.
	* @param {Number} z - The z coordinate of the cell.
	* @return {Number} The cell key.
	*/
	getKey( x, y, z ) {

		return ( ( ( x & 1023 ) << 20 ) | ( ( y & 1023 ) << 10 ) | ( z & 1023 ) ) >>> 0;

	}

	/**
	* Computes the key of the cell which contains the given position vector.
	*
	* @param {Vector3} position - The given position.
	* @return {Number} The cell key.
	*/
	getKeyForPosition( position ) {

		const x = Math.floor( position.x / this.cellSize );
		const y = Math.floor( position.y / this.cellSize );
		const z = Math.floor( position.z / this.cellSize );

		return this.getKey( x, y, z );

	}

	/**
	* Updates the cell assignment of a given game entity.
	*
	* @param {GameEntity} entity - The entity to update.
	* @param {Number} [currentIndex=-1] - The current cell key of the entity.
	* @return {Number} The new cell key for the given game entity.
	*/
	updateEntity( entity, currentIndex = - 1 ) {

		const newIndex = this.getKeyForPosition( entity.position );

		if ( currentIndex !== newIndex ) {

			this.addEntityToPartition( entity, newIndex );

			if ( currentIndex !== - 1 ) {

				this.removeEntityFromPartition( entity, currentIndex );

			}

		}

		return newIndex;

	}

	/**
	* Adds an entity to a specific cell.
	*
	* @param {GameEntity} entity - The entity to add.
	* @param {Number} [key] - The key of the cell.
	* @return {SpatialHashGrid} A reference to this spatial index.
	*/
	addEntityToPartition( entity, key = this.getKeyForPosition( entity.position ) ) {

		let cell = this.cells.get( key );

		if ( cell === undefined ) {

			cell = new Array();
			this.cells.set( key, cell );

		}

		cell.push( entity );

		return this;

	}

	/**
	* Removes an entity from a specific cell.
	*
	* @param {GameEntity} entity - The entity to remove.
	* @param {Number} key - The key of the cell.
	* @return {SpatialHashGrid} A reference to this spatial index.
	*/
	removeEntityFromPartition( entity, key ) {

		const cell = this.cells.get( key );

		if ( cell !== undefined ) {

			const index = cell.indexOf( entity );

			if ( index !== - 1 ) cell.splice( index, 1 );

			if ( cell.length === 0 ) this.cells.delete( key );

		}

		return this;

	}

	/**
	* Performs a query to the spatial index according the the given position and
	* radius. The method determines all cells overlapping the query region and
	* stores all entries of those cells in the given result array.
	*
	* @param {Vector3} position - The given query position.
	* @param {Number} radius - The given query radius.
	* @param {Array<Any>} result - The result array.
	* @return {Array<Any>} The result array.
	*/
	query( position, radius, result ) {

		const cells = this.cells;

		result.length = 0;

		// compute the cell coordinate range which overlaps the query region

		const minX = Math.floor( ( position.x - radius ) / this.cellSize );
		const maxX = Math.floor( ( position.x + radius ) / this.cellSize );
		const minY = Math.floor( ( position.y - radius ) / this.cellSize );
		const maxY = Math.floor( ( position.y + radius ) / this.cellSize );
		const minZ = Math.floor( ( position.z - radius ) / this.cellSize );
		const maxZ = Math.floor( ( position.z + radius ) / this.cellSize );

		// precompute the key contribution of each cell coordinate once; the
		// key of every overlapping cell is then assembled with bitwise OR so
		// the inner loops only perform map lookups

		const spanX = maxX - minX;
		const spanY = maxY - minY;
		const spanZ = maxZ - minZ;

		const keysX = new Array( spanX + 1 );
		const keysY = new Array( spanY + 1 );
		const keysZ = new Array( spanZ + 1 );

		for ( let i = 0; i <= spanX; i ++ ) keysX[ i ] = this.getKey( minX + i, 0, 0 );
		for ( let i = 0; i <= spanY; i ++ ) keysY[ i ] = this.getKey( 0, minY + i, 0 );
		for ( let i = 0; i <= spanZ; i ++ ) keysZ[ i ] = this.getKey( 0, 0, minZ + i );

		for ( let x = 0; x <= spanX; x ++ ) {

			const keyX = keysX[ x ];

			for ( let y = 0; y <= spanY; y ++ ) {

				const keyXY = keyX | keysY[ y ];

				for ( let z = 0; z <= spanZ; z ++ ) {

					const cell = cells.get( ( keyXY | keysZ[ z ] ) >>> 0 );

					if ( cell !== undefined ) {

						result.push( ...cell );

					}

				}

			}

		}

		return result;

	}

	/**
	* Removes all entities from all cells.
	*
	* @return {SpatialHashGrid} A reference to this spatial index.
	*/
	makeEmpty() {

		this.cells.clear();

		return this;

	}

	/**
	* Transforms this instance into a JSON object.
	*
	* @return {Object} The JSON object.
	*/
	toJSON() {

		const json = {
			type: this.constructor.name,
			cellSize: this.cellSize,
			cells: new Array()
		};

		for ( const [ key, cell ] of this.cells ) {

			json.cells.push( {
				key: key,
				entries: cell.map( ( entry ) => entry.uuid )
			} );

		}

		return json;

	}

	/**
	* Restores this instance from the given JSON object.
	*
	* @param {Object} json - The JSON object.
	* @return {SpatialHashGrid} A reference to this spatial index.
	*/
	fromJSON( json ) {

		this.cells.clear();

		this.cellSize = json.cellSize;

		for ( let i = 0, l = json.cells.length; i < l; i ++ ) {

			const cell = json.cells[ i ];
			this.cells.set( cell.key, cell.entries.slice() );

		}

		return this;

	}

	/**
	* Restores UUIDs with references to GameEntity objects.
	*
	* @param {Map<String,GameEntity>} entities - Maps game entities to UUIDs.
	* @return {SpatialHashGrid} A reference to this spatial index.
	*/
	resolveReferences( entities ) {

		for ( const cell of this.cells.values() ) {

			for ( let i = 0, l = cell.length; i < l; i ++ ) {

				cell[ i ] = entities.get( cell[ i ] );

			}

		}

		return this;

	}

}

export { SpatialHashGrid };
