import java.io.*;
import java.nio.file.*;
import java.util.*;

public class Report {
  public static void main(String[] args) throws IOException {
    if (args.length != 1) throw new IllegalArgumentException("Usage: java Report.java session.csv");
    Locale.setDefault(Locale.ROOT);
    try (BufferedReader reader = Files.newBufferedReader(Path.of(args[0]))) {
      String header = reader.readLine();
      if (!"seconds,lip_corner_lift,brow_raise,eye_closure,jaw_opening,lip_pucker,cheek_squint".equals(header)) throw new IOException("Expected an XVO CSV");
      String[] names = header.split(",");
      double[] sums = new double[6], max = new double[6], peak = new double[6];
      int count = 0;
      double last = -1;
      for (String line;(line=reader.readLine())!=null;) {
        String[] values = line.split(",",-1);
        if(values.length!=7)throw new IOException("Invalid column count");
        double t=Double.parseDouble(values[0]);
        if(!Double.isFinite(t)||t<0||t<last)throw new IOException("Invalid time");
        last=t;
        for(int i=0;i<6;i++){
          double n=Double.parseDouble(values[i+1]);
          if(!Double.isFinite(n)||n<0||n>100)throw new IOException("Invalid score");
          sums[i]+=n;
          if(n>max[i]||count==0){max[i]=n;peak[i]=t;}
        }
        count++;
      }
      if(count==0)throw new IOException("No tracked samples");
      System.out.printf("XVO | %d tracked samples | last sample %.2fs%n",count,last);
      System.out.printf("%-20s %8s %8s %10s%n","Movement","Mean","Peak","Peak time");
      for(int i=0;i<6;i++)System.out.printf("%-20s %8.2f %8.0f %9.2fs%n",names[i+1],sums[i]/count,max[i],peak[i]);
    }
  }
}
