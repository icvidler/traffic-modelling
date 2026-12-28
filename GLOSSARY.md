# Traffic Modelling

A visual model of one-way traffic on a closed circuit. It exists to show how following distance and lane changes affect traffic flow.

## Language

### Road

**Circuit**:
The closed loop of road that all cars travel around in one direction.
_Avoid_: Track, route

**Lane**:
One of the one to three parallel paths on the circuit. All lanes go in the same direction.

**Density**:
The number of cars for each unit length of circuit.

### Drivers

**Desired Speed**:
The speed a driver would choose on an empty road. The actual speed is a result of the traffic.
_Avoid_: Speed limit, max speed

**Driver Variation**:
The spread of desired speeds between drivers.

**Following Time**:
The time gap, in seconds, that a driver wants to keep to the car in front.
_Avoid_: Following distance, headway

**Lane Change Willingness**:
How small an advantage is sufficient for a driver to change lanes. At zero, no driver changes lanes.
_Avoid_: Lane change rate, lane change frequency

**Manual Driver**:
A driver without cruise control, who eases off at random, reacts late, and slows down more than necessary when close to the car in front.
_Avoid_: Human driver, inattentive driver

**Ease-off**:
A short time in which a manual driver releases the accelerator without a cause in the traffic.

### Results

**Flow**:
The number of cars that pass a point on the circuit each hour, for all lanes together.
_Avoid_: Throughput, volume

**Jam**:
A group of stopped or almost stopped cars that moves backward through the traffic.

**Disturbance**:
A short, hard brake that the user causes on one car. The car loses 30 to 50 % of its speed, but does not stop.
