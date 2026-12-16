# Module 1: JAVAMIDTERMS

Java break and continue Statements

In Java, break and continue are control flow statements used to manage loops and switch cases.

1. break Statement

The break statement is used to terminate a loop or switch statement immediately.

Usage in Loops

When break is encountered inside a loop, the loop is terminated, and execution resumes after the loop.

Example: Using break in a Loop

public class BreakExample {

public static void main(String[] args) {

for (int i = 1; i <= 10; i++) {

if (i == 5) {

System.out.println("Breaking at " + i);

break; // Exits the loop when i is 5

}

System.out.println(i);

} } }

OUTPUT:

1

2

3

4

Breaking at 5

Usage in Switch Case

The break statement is commonly used in switch cases to prevent fall-through.

Example: Using break in Switch Case

public class BreakSwitchExample {

public static void main(String[] args) {

int number = 2;

switch (number) {

case 1:

System.out.println("One");

break;

case 2:

System.out.println("Two");

break; // Prevents execution of the next case

case 3:

System.out.println("Three");

break;

default:

System.out.println("Invalid number");

} } }

OUTPUT:

Two

2. continue Statement

The continue statement skips the current iteration and moves to the next iteration of the loop.

Example: Using continue in a Loop

public class ContinueExample {

public static void main(String[] args) {

for (int i = 1; i <= 5; i++) {

if (i == 3) {

System.out.println("Skipping " + i);

continue; // Skips the rest of the loop body for i = 3

}

System.out.println(i);

} } }

OUTPUT:

1

2

Skipping 3

4

5

3. Labeled break and continue

Java allows labeled break and continue statements to control nested loops.

Labeled break Example

public class LabeledBreakExample {

public static void main(String[] args) {

outerLoop:

for (int i = 1; i <= 3; i++) {

for (int j = 1; j <= 3; j++) {

if (i == 2 && j == 2) {

System.out.println("Breaking outer loop at i=" + i + ", j=" + j);

break outerLoop; // Exits both loops

}

System.out.println(i + ", " + j);

} } } }

OUTPUT:

1, 1

1, 2

1, 3

2, 1

Breaking outer loop at i=2, j=2

Labeled continue Example

public class LabeledContinueExample {

public static void main(String[] args) {

outerLoop:

for (int i = 1; i <= 3; i++) {

for (int j = 1; j <= 3; j++) {

if (i == 2 && j == 2) {

System.out.println("Skipping i=" + i + ", j=" + j);

continue outerLoop; // Skips to next iteration of the outer loop

}

System.out.println(i + ", " + j);

} } } }

OUTPUT:

1, 1

1, 2

1, 3

2, 1

Skipping i=2, j=2

3, 1

3, 2

3, 3
